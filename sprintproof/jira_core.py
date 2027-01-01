"""
Core engine for the JIRA Performance Review Extractor.

Both jira_cli.py (command line) and jira_gui.py (desktop app) are thin
front-ends over this module. All JIRA access, scoring and Excel export
logic lives here so the two front-ends never drift apart.
"""

import re
import time
from datetime import datetime, timezone
from collections import defaultdict

import requests
from requests.auth import HTTPBasicAuth
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry
import pandas as pd
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter
from openpyxl.formatting.rule import ColorScaleRule
from openpyxl.worksheet.table import Table, TableStyleInfo


# ---------------------------------------------------------------------------
# Fields requested from JIRA. ('resolved' removed - it is a JQL clause name,
# not a real field; the real field is 'resolutiondate'.)
# ---------------------------------------------------------------------------
SEARCH_FIELDS = [
    'project', 'summary', 'status', 'priority', 'issuetype',
    'created', 'resolutiondate', 'comment', 'description',
    'assignee', 'reporter', 'creator',
    'updated', 'worklog', 'labels', 'components', 'fixVersions',
    'timetracking', 'attachment', 'subtasks', 'parent',
]

STORY_POINT_NAME_RE = re.compile(r'story.?point', re.IGNORECASE)


def extract_story_points(fields, field_ids):
    """Different projects on the same JIRA instance can use different story
    point fields (classic 'Story Points' vs team-managed 'Story point
    estimate'); take whichever one is actually populated on this ticket."""
    for fid in field_ids:
        val = fields.get(fid)
        if val not in (None, ''):
            try:
                return float(val)
            except (TypeError, ValueError):
                continue
    return 0.0

APPRECIATION_KEYWORDS = [
    'thank', 'thanks', 'great', 'excellent', 'awesome', 'appreciate',
    'good job', 'well done', 'nice work', 'perfect', 'amazing', 'fantastic',
    'impressed', 'helpful', 'outstanding', 'wonderful', 'brilliant',
    'superb', 'stellar', 'phenomenal', 'exceptional', 'kudos',
]
APPRECIATION_EMOJI = {'👍', '🎉', '💯', '🙌', '👏', '⭐', '✨', '🔥'}
NEGATION_WORDS = {'not', 'no', 'never', 'hardly', 'barely', "isn't", "wasn't",
                   "aren't", "weren't", "don't", "doesn't", "didn't", "n't"}


def default_report_filename(display_name, start_date, end_date):
    safe_name = re.sub(r'[^A-Za-z0-9]+', '_', display_name or 'User').strip('_')
    return f"JIRA_Performance_Review_{safe_name}_{start_date}_to_{end_date}.xlsx"


def _parse_dt(value):
    if not value:
        return None
    try:
        return datetime.fromisoformat(str(value).replace('Z', '+00:00'))
    except ValueError:
        return None


def _tokenize(text):
    return re.findall(r"[a-z']+", text.lower())


def detect_appreciation(text):
    """Word-boundary keyword match with a simple negation check, so
    'not great' / 'nice' (substring of 'entice') don't false-positive."""
    if not text:
        return False
    lower = text.lower()
    tokens = _tokenize(lower)

    for kw in APPRECIATION_KEYWORDS:
        if ' ' in kw:
            idx = lower.find(kw)
            if idx == -1:
                continue
            preceding = _tokenize(lower[:idx])[-4:]
        else:
            if kw not in tokens:
                continue
            i = tokens.index(kw)
            preceding = tokens[max(0, i - 4):i]
        if not any(w in NEGATION_WORDS for w in preceding):
            return True

    return any(e in text for e in APPRECIATION_EMOJI)


class JiraConnection:
    """Thin HTTP wrapper: auth, retries/backoff, and the current user."""

    def __init__(self, jira_url, email, api_token, log=print):
        self.base_url = jira_url.rstrip('/')
        self.auth = HTTPBasicAuth(email, api_token)
        self.log = log
        self.session = requests.Session()
        retry = Retry(
            total=5, backoff_factor=1.5,
            status_forcelist=[429, 500, 502, 503, 504],
            allowed_methods=["GET", "POST"],
            respect_retry_after_header=True,
        )
        adapter = HTTPAdapter(max_retries=retry)
        self.session.mount('https://', adapter)
        self.session.mount('http://', adapter)
        self.headers = {"Accept": "application/json", "Content-Type": "application/json"}

        self.account_id = None
        self.display_name = None
        self._changelog_supported = True
        self.story_point_fields = []  # [{'id': ..., 'name': ...}, ...]
        self._verify_identity()
        self._discover_story_point_fields()

    def _verify_identity(self):
        resp = self.session.get(f"{self.base_url}/rest/api/3/myself",
                                 headers=self.headers, auth=self.auth, timeout=30)
        if resp.status_code != 200:
            raise ConnectionError(
                f"Could not authenticate to JIRA (status {resp.status_code}): {resp.text[:300]}"
            )
        data = resp.json()
        self.account_id = data.get('accountId')
        self.display_name = data.get('displayName')
        self.log(f"[OK] Connected as {self.display_name} ({self.account_id})")

    def _discover_story_point_fields(self):
        try:
            resp = self.session.get(f"{self.base_url}/rest/api/3/field",
                                     headers=self.headers, auth=self.auth, timeout=30)
            if resp.status_code != 200:
                self.log(f"  [WARN] Could not list fields (status {resp.status_code}); "
                         f"story points will show as 0.")
                return
            matches = [f for f in resp.json()
                       if f.get('id', '').startswith('customfield_')
                       and STORY_POINT_NAME_RE.search(f.get('name', ''))]
            self.story_point_fields = [{'id': f['id'], 'name': f['name']} for f in matches]
            if self.story_point_fields:
                names = ', '.join(f"{f['id']} ({f['name']})" for f in self.story_point_fields)
                self.log(f"[OK] Story point field(s) detected: {names}")
            else:
                self.log("  [WARN] No story point custom field found on this JIRA instance.")
        except requests.RequestException as e:
            self.log(f"  [WARN] Field discovery failed: {e}")

    @property
    def story_point_field_ids(self):
        return [f['id'] for f in self.story_point_fields]

    def clause_supported(self, jql):
        """Probe a JQL clause with a 1-row query; returns True/False."""
        resp = self.session.post(
            f"{self.base_url}/rest/api/3/search/jql",
            headers=self.headers, auth=self.auth, timeout=30,
            json={'jql': jql, 'maxResults': 1, 'fields': ['summary']},
        )
        return resp.status_code == 200

    def search(self, jql, fields, expand=None, max_results=None, page_size=100,
               on_page=None):
        """Paginated search/jql with nextPageToken. Returns the list of issues."""
        url = f"{self.base_url}/rest/api/3/search/jql"
        issues = []
        next_token = None
        use_expand = expand if self._changelog_supported else None

        while True:
            body = {'jql': jql, 'maxResults': page_size, 'fields': fields}
            if use_expand:
                body['expand'] = use_expand
            if next_token:
                body['nextPageToken'] = next_token

            resp = self.session.post(url, headers=self.headers, auth=self.auth,
                                      json=body, timeout=60)

            if resp.status_code == 400 and use_expand:
                # Some tenants/endpoints reject 'expand' on this endpoint - drop it
                # and keep going without time-weighted ownership data.
                self._changelog_supported = False
                use_expand = None
                continue

            if resp.status_code != 200:
                self.log(f"  [ERROR] {resp.status_code} on search: {resp.text[:300]}")
                break

            data = resp.json()
            page = data.get('issues', [])
            issues.extend(page)
            if on_page:
                on_page(len(page), len(issues))

            next_token = data.get('nextPageToken')
            if data.get('isLast', True) or not next_token:
                break
            if max_results and len(issues) >= max_results:
                break

        return issues

    def get_full_comments(self, issue_key):
        comments, start_at = [], 0
        while True:
            resp = self.session.get(
                f"{self.base_url}/rest/api/3/issue/{issue_key}/comment",
                headers=self.headers, auth=self.auth, timeout=30,
                params={'startAt': start_at, 'maxResults': 100},
            )
            if resp.status_code != 200:
                break
            data = resp.json()
            comments.extend(data.get('comments', []))
            start_at += len(data.get('comments', []))
            if start_at >= data.get('total', 0) or not data.get('comments'):
                break
        return comments

    def get_full_worklogs(self, issue_key):
        worklogs, start_at = [], 0
        while True:
            resp = self.session.get(
                f"{self.base_url}/rest/api/3/issue/{issue_key}/worklog",
                headers=self.headers, auth=self.auth, timeout=30,
                params={'startAt': start_at, 'maxResults': 100},
            )
            if resp.status_code != 200:
                break
            data = resp.json()
            worklogs.extend(data.get('worklogs', []))
            start_at += len(data.get('worklogs', []))
            if start_at >= data.get('total', 0) or not data.get('worklogs'):
                break
        return worklogs


# ---------------------------------------------------------------------------
# Involvement discovery
# ---------------------------------------------------------------------------

def _candidate_clauses():
    return [
        "assignee = currentUser()",
        "assignee was currentUser()",
        "creator = currentUser()",
        "reporter = currentUser()",
        "watcher = currentUser()",
        'comment ~ currentUser()',
    ]


def _date_bound(start_date, end_date):
    return f'created <= "{end_date}" AND updated >= "{start_date}"'


def build_involvement_jql(conn, start_date, end_date, log=print):
    """Figures out which involvement clauses this tenant actually supports,
    then combines them with ONE shared date bound (fixes the old bug where
    each bucket used a different, inconsistent date field)."""
    supported = []
    for clause in _candidate_clauses():
        try:
            if conn.clause_supported(clause):
                supported.append(clause)
            else:
                log(f"  [SKIP] JQL clause not supported on this JIRA instance: {clause}")
        except requests.RequestException as e:
            log(f"  [SKIP] Could not verify clause '{clause}': {e}")

    if not supported:
        raise RuntimeError("None of the involvement JQL clauses are supported on this JIRA instance.")

    combined = "(" + " OR ".join(supported) + ")"
    return f"{combined} AND {_date_bound(start_date, end_date)}"


def discover_projects(conn, start_date, end_date, log=print, progress=None):
    """Phase 1: cheap scan - just enough fields to list projects + counts."""
    jql = build_involvement_jql(conn, start_date, end_date, log=log)

    def on_page(page_n, total_n):
        log(f"  Discovery: {total_n} tickets scanned so far...")
        if progress:
            progress(total_n, None)

    issues = conn.search(jql, fields=['project'], on_page=on_page)

    projects = defaultdict(lambda: {'name': '', 'count': 0, 'keys': []})
    for issue in issues:
        key = issue['key']
        proj = issue.get('fields', {}).get('project', {}) or {}
        pkey = proj.get('key', key.split('-')[0])
        projects[pkey]['name'] = proj.get('name', pkey)
        projects[pkey]['count'] += 1
        projects[pkey]['keys'].append(key)

    result = [
        {'key': k, 'name': v['name'], 'count': v['count'], 'issue_keys': v['keys']}
        for k, v in projects.items()
    ]
    result.sort(key=lambda r: r['count'], reverse=True)
    log(f"[SUMMARY] Found activity across {len(result)} project(s), {len(issues)} ticket(s) total.")
    return result


# ---------------------------------------------------------------------------
# Detailed fetch
# ---------------------------------------------------------------------------

def fetch_ticket_details(conn, issue_keys, log=print, progress=None, chunk_size=75):
    all_issues = []
    keys = list(issue_keys)
    total = len(keys)

    fields_to_fetch = SEARCH_FIELDS + [fid for fid in conn.story_point_field_ids if fid not in SEARCH_FIELDS]

    for i in range(0, total, chunk_size):
        chunk = keys[i:i + chunk_size]
        jql = "key in (" + ", ".join(chunk) + ")"
        issues = conn.search(jql, fields=fields_to_fetch, expand=['changelog'], page_size=chunk_size)
        all_issues.extend(issues)
        log(f"  Fetched details for {min(i + chunk_size, total)}/{total} tickets...")
        if progress:
            progress(min(i + chunk_size, total), total)

    # Backfill comments/worklogs that JIRA truncated in the search response
    # (the 'total' field in each collection tells us when that happened).
    deep_fetch_count = 0
    for issue in all_issues:
        fields = issue['fields']
        key = issue['key']

        comment_block = fields.get('comment') or {}
        if comment_block.get('total', 0) > len(comment_block.get('comments', [])):
            comment_block['comments'] = conn.get_full_comments(key)
            deep_fetch_count += 1

        worklog_block = fields.get('worklog') or {}
        if worklog_block.get('total', 0) > len(worklog_block.get('worklogs', [])):
            worklog_block['worklogs'] = conn.get_full_worklogs(key)
            deep_fetch_count += 1

    if deep_fetch_count:
        log(f"  [INFO] Backfilled {deep_fetch_count} truncated comment/worklog collection(s) via full fetch.")

    return all_issues, conn._changelog_supported


# ---------------------------------------------------------------------------
# Effort scoring - "how much of this ticket did I actually do"
# ---------------------------------------------------------------------------

BAND_THRESHOLDS = [
    (65, "Primary Owner"),
    (40, "Significant Contributor"),
    (18, "Moderate / Partial"),
    (1, "Minor / Peripheral"),
    (0, "No Direct Activity (watcher / nominal)"),
]


def _band_for_score(score):
    for threshold, label in BAND_THRESHOLDS:
        if score >= threshold:
            return label
    return BAND_THRESHOLDS[-1][1]


def _assignment_ratio(fields, changelog_available, account_id):
    """Fraction of the ticket's lifetime the account held the assignee role.
    Falls back to a coarse estimate when changelog data isn't available."""
    created = _parse_dt(fields.get('created'))
    resolved = _parse_dt(fields.get('resolutiondate')) or datetime.now(timezone.utc)
    current_assignee = (fields.get('assignee') or {}).get('accountId')
    histories = (fields.get('changelog') or {}).get('histories', [])

    if not changelog_available or not histories:
        if current_assignee == account_id:
            return (1.0 if fields.get('resolutiondate') else 0.8), 'Estimated'
        return 0.0, 'Estimated'

    events = []
    first_from = None
    for h in histories:
        ts = _parse_dt(h.get('created'))
        for item in h.get('items', []):
            if item.get('field') == 'assignee':
                if first_from is None and not events:
                    first_from = item.get('from')
                events.append((ts, item.get('to')))
    events.sort(key=lambda e: e[0])

    if not events:
        ratio = 1.0 if current_assignee == account_id else 0.0
        return ratio, 'Time-weighted'

    timeline = []
    cursor_time, cursor_assignee = created, first_from
    for ts, new_assignee in events:
        if ts and cursor_time and ts > cursor_time:
            timeline.append((cursor_time, ts, cursor_assignee))
        cursor_time, cursor_assignee = ts, new_assignee
    if cursor_time and resolved > cursor_time:
        timeline.append((cursor_time, resolved, cursor_assignee))

    total_seconds = max((resolved - created).total_seconds(), 1) if created else 1
    user_seconds = sum((end - start).total_seconds()
                        for start, end, assignee in timeline if assignee == account_id)

    return min(1.0, user_seconds / total_seconds), 'Time-weighted'


def score_ticket_effort(issue, account_id, changelog_available):
    fields = issue['fields']
    fields = {**fields, 'changelog': issue.get('changelog', {})}

    comments = (fields.get('comment') or {}).get('comments', [])
    total_comments = len(comments)
    user_comments = [c for c in comments if (c.get('author') or {}).get('accountId') == account_id]

    worklogs = (fields.get('worklog') or {}).get('worklogs', [])
    total_worklog_s = sum(w.get('timeSpentSeconds', 0) for w in worklogs)
    user_worklog_s = sum(w.get('timeSpentSeconds', 0) for w in worklogs
                         if (w.get('author') or {}).get('accountId') == account_id)

    is_creator = (fields.get('creator') or {}).get('accountId') == account_id
    is_reporter = (fields.get('reporter') or {}).get('accountId') == account_id
    is_current_assignee = (fields.get('assignee') or {}).get('accountId') == account_id

    ownership_ratio, ownership_basis = _assignment_ratio(fields, changelog_available, account_id)

    categories = [('ownership', 40, ownership_ratio)]
    if total_worklog_s > 0:
        categories.append(('worklog', 20, user_worklog_s / total_worklog_s))
    if total_comments > 0:
        categories.append(('comments', 20, min(1.0, len(user_comments) / total_comments)))
    categories.append(('authorship', 20, (0.5 if is_creator else 0) + (0.5 if is_reporter else 0)))

    weight_sum = sum(w for _, w, _ in categories)
    score = (sum(w * r for _, w, r in categories) / weight_sum * 100) if weight_sum else 0.0

    return {
        'effort_score': round(score, 1),
        'effort_band': _band_for_score(score),
        'ownership_ratio': round(ownership_ratio, 2),
        'ownership_basis': ownership_basis,
        'comment_share': round(len(user_comments) / total_comments, 2) if total_comments else None,
        'worklog_share': round(user_worklog_s / total_worklog_s, 2) if total_worklog_s else None,
        'is_creator': is_creator,
        'is_reporter': is_reporter,
        'is_current_assignee': is_current_assignee,
        'user_comment_count': len(user_comments),
        'total_comment_count': total_comments,
        'user_worklog_seconds': user_worklog_s,
        'total_worklog_seconds': total_worklog_s,
    }


def _extract_text_from_adf(body):
    if not isinstance(body, dict):
        return str(body or '')
    parts = []

    def walk(node):
        if isinstance(node, dict):
            if node.get('type') == 'text':
                parts.append(node.get('text', ''))
            for child in node.get('content', []):
                walk(child)
        elif isinstance(node, list):
            for item in node:
                walk(item)

    walk(body)
    return ' '.join(parts)


def analyze_involvement_label(fields, account_id):
    parts = []
    if (fields.get('creator') or {}).get('accountId') == account_id:
        parts.append('Creator')
    if (fields.get('reporter') or {}).get('accountId') == account_id:
        parts.append('Reporter')
    if (fields.get('assignee') or {}).get('accountId') == account_id:
        parts.append('Current Assignee')
    comments = (fields.get('comment') or {}).get('comments', [])
    n = sum(1 for c in comments if (c.get('author') or {}).get('accountId') == account_id)
    if n:
        parts.append(f'Commented ({n})')
    worklogs = (fields.get('worklog') or {}).get('worklogs', [])
    n = sum(1 for w in worklogs if (w.get('author') or {}).get('accountId') == account_id)
    if n:
        parts.append(f'Logged Work ({n})')
    return ', '.join(parts) if parts else 'Watcher / No direct activity'


def process_tickets_for_review(issues, account_id, changelog_available, story_point_field_ids=None):
    story_point_field_ids = story_point_field_ids or []
    processed, appreciations, my_comments_detailed = [], [], []

    for issue in issues:
        fields = issue.get('fields', {})
        key = issue.get('key', '')
        comments = (fields.get('comment') or {}).get('comments', [])

        effort = score_ticket_effort(issue, account_id, changelog_available)

        row = {
            'Ticket ID': key,
            'Project': (fields.get('project') or {}).get('key', key.split('-')[0]),
            'Summary': fields.get('summary', ''),
            'Type': (fields.get('issuetype') or {}).get('name', ''),
            'Priority': (fields.get('priority') or {}).get('name', ''),
            'Status': (fields.get('status') or {}).get('name', ''),
            'Created': fields.get('created', ''),
            'Updated': fields.get('updated', ''),
            'Resolved': fields.get('resolutiondate', ''),
            'Story Points': extract_story_points(fields, story_point_field_ids),
            'My Involvement': analyze_involvement_label(fields, account_id),
            'Effort Score (%)': effort['effort_score'],
            'Effort Band': effort['effort_band'],
            'Ownership Basis': effort['ownership_basis'],
            'Creator': (fields.get('creator') or {}).get('displayName', ''),
            'Reporter': (fields.get('reporter') or {}).get('displayName', ''),
            'Current Assignee': (fields.get('assignee') or {}).get('displayName', 'Unassigned'),
            'Labels': ', '.join(fields.get('labels') or []),
            'Components': ', '.join(c.get('name', '') for c in (fields.get('components') or [])),
            'Total Comments': len(comments),
            'My Comments Count': effort['user_comment_count'],
            'Attachments': len(fields.get('attachment') or []),
            'Time Spent': (fields.get('timetracking') or {}).get('timeSpent', ''),
            'Original Estimate': (fields.get('timetracking') or {}).get('originalEstimate', ''),
        }

        created_dt, resolved_dt = _parse_dt(fields.get('created')), _parse_dt(fields.get('resolutiondate'))
        row['Resolution Days'] = (resolved_dt - created_dt).days if created_dt and resolved_dt else ''
        row['Weighted Story Points'] = round(row['Story Points'] * effort['effort_score'] / 100, 2)

        for c in comments:
            if (c.get('author') or {}).get('accountId') == account_id:
                my_comments_detailed.append({
                    'Ticket ID': key, 'Ticket Summary': row['Summary'],
                    'Comment Date': c.get('created', ''),
                    'My Comment': _extract_text_from_adf(c.get('body', '')),
                })
            else:
                text = _extract_text_from_adf(c.get('body', ''))
                if detect_appreciation(text):
                    appreciations.append({
                        'Ticket ID': key, 'Ticket Summary': row['Summary'],
                        'From': (c.get('author') or {}).get('displayName', 'Unknown'),
                        'Date': c.get('created', ''), 'Comment': text[:1000],
                    })

        row['Appreciation Count'] = sum(1 for a in appreciations if a['Ticket ID'] == key)
        processed.append(row)

    return processed, appreciations, my_comments_detailed


def generate_summary_stats(processed_data):
    df = pd.DataFrame(processed_data)
    if df.empty:
        return {'Total Tickets': 0}

    involvement_counts = defaultdict(int)
    for inv in df['My Involvement']:
        for part in str(inv).split(', '):
            involvement_counts[part] += 1

    return {
        'Total Tickets': len(df),
        'By Type': df['Type'].value_counts().to_dict(),
        'By Priority': df['Priority'].value_counts().to_dict(),
        'By Status': df['Status'].value_counts().to_dict(),
        'By Project': df['Project'].value_counts().to_dict(),
        'By Involvement': dict(involvement_counts),
        'By Effort Band': df['Effort Band'].value_counts().to_dict(),
        'Total Story Points': df['Story Points'].sum(),
        'Total Weighted Story Points': round(df['Weighted Story Points'].sum(), 1),
        'Avg Resolution Days': pd.to_numeric(df['Resolution Days'], errors='coerce').mean() or 0,
        'Total Appreciations': df['Appreciation Count'].sum(),
        'Total Comments Made': df['My Comments Count'].sum(),
        'Tickets Resolved': int(df['Resolved'].notna().sum()),
        'Tickets In Progress': int(df['Resolved'].isna().sum()),
        'Avg Effort Score': round(df['Effort Score (%)'].mean(), 1),
    }


# ---------------------------------------------------------------------------
# Excel export with real formatting
# ---------------------------------------------------------------------------

HEADER_FILL = PatternFill(start_color="1F4E78", end_color="1F4E78", fill_type="solid")
HEADER_FONT = Font(color="FFFFFF", bold=True)


def _style_sheet(ws, df, color_scale_col=None):
    if df.empty:
        return
    for col_idx, col_name in enumerate(df.columns, start=1):
        cell = ws.cell(row=1, column=col_idx)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(vertical="center")
        max_len = max([len(str(col_name))] + [len(str(v)) for v in df[col_name].astype(str).values[:500]])
        ws.column_dimensions[get_column_letter(col_idx)].width = min(max(max_len + 2, 10), 60)

    ws.freeze_panes = "A2"
    last_col = get_column_letter(len(df.columns))
    ws.auto_filter.ref = f"A1:{last_col}{len(df) + 1}"

    if color_scale_col and color_scale_col in df.columns:
        idx = list(df.columns).index(color_scale_col) + 1
        col_letter = get_column_letter(idx)
        rng = f"{col_letter}2:{col_letter}{len(df) + 1}"
        ws.conditional_formatting.add(rng, ColorScaleRule(
            start_type='min', start_color='F8696B',
            mid_type='percentile', mid_value=50, mid_color='FFEB84',
            end_type='max', end_color='63BE7B',
        ))


def export_to_excel(processed_data, appreciations, my_comments, stats, filename,
                     meta_notes=None, log=print):
    column_order = [
        'Ticket ID', 'Project', 'Summary', 'Type', 'Priority', 'Status',
        'My Involvement', 'Effort Score (%)', 'Effort Band', 'Ownership Basis',
        'Weighted Story Points', 'Story Points',
        'Creator', 'Reporter', 'Current Assignee',
        'Created', 'Updated', 'Resolved', 'Resolution Days',
        'My Comments Count', 'Appreciation Count', 'Total Comments',
        'Labels', 'Components', 'Time Spent', 'Original Estimate', 'Attachments',
    ]

    with pd.ExcelWriter(filename, engine='openpyxl') as writer:
        df_tickets = pd.DataFrame(processed_data)
        if not df_tickets.empty:
            cols = [c for c in column_order if c in df_tickets.columns]
            df_tickets = df_tickets[cols]
            df_tickets.to_excel(writer, sheet_name='All Tickets', index=False)
            _style_sheet(writer.sheets['All Tickets'], df_tickets, color_scale_col='Effort Score (%)')

        effort_cols = ['Ticket ID', 'Project', 'Summary', 'My Involvement',
                       'Effort Score (%)', 'Effort Band', 'Ownership Basis',
                       'My Comments Count', 'Total Comments',
                       'Story Points', 'Weighted Story Points']
        df_effort = pd.DataFrame(processed_data)
        if not df_effort.empty:
            df_effort = df_effort[[c for c in effort_cols if c in df_effort.columns]]
            df_effort = df_effort.sort_values('Effort Score (%)', ascending=False)
            df_effort.to_excel(writer, sheet_name='Effort Analysis', index=False)
            _style_sheet(writer.sheets['Effort Analysis'], df_effort, color_scale_col='Effort Score (%)')

        df_comments = pd.DataFrame(my_comments)
        if not df_comments.empty:
            df_comments.to_excel(writer, sheet_name='My Comments', index=False)
            _style_sheet(writer.sheets['My Comments'], df_comments)

        df_appr = pd.DataFrame(appreciations)
        if not df_appr.empty:
            df_appr.to_excel(writer, sheet_name='Appreciations Received', index=False)
            _style_sheet(writer.sheets['Appreciations Received'], df_appr)

        stats_rows = [['=== OVERALL METRICS ===', '']]
        for k in ['Total Tickets', 'Tickets Resolved', 'Tickets In Progress',
                  'Total Story Points', 'Total Weighted Story Points',
                  'Avg Effort Score', 'Avg Resolution Days',
                  'Total Appreciations Received', 'Total Comments Made']:
            key = 'Total Appreciations Received' if k == 'Total Appreciations Received' else k
            val = stats.get(k) if k != 'Total Appreciations Received' else stats.get('Total Appreciations')
            if isinstance(val, float):
                val = f"{val:.1f}"
            stats_rows.append([k, val if val is not None else 0])
        stats_rows.append(['', ''])

        for section, field in [('EFFORT BAND BREAKDOWN', 'By Effort Band'),
                                ('BY PROJECT', 'By Project'),
                                ('MY INVOLVEMENT', 'By Involvement'),
                                ('TICKETS BY TYPE', 'By Type'),
                                ('TICKETS BY PRIORITY', 'By Priority'),
                                ('TICKETS BY STATUS', 'By Status')]:
            stats_rows.append([f'=== {section} ===', ''])
            for k, v in stats.get(field, {}).items():
                stats_rows.append([k, v])
            stats_rows.append(['', ''])

        df_stats = pd.DataFrame(stats_rows, columns=['Metric', 'Value'])
        df_stats.to_excel(writer, sheet_name='Summary Stats', index=False)
        _style_sheet(writer.sheets['Summary Stats'], df_stats)

        if meta_notes:
            df_notes = pd.DataFrame({'Data Quality Notes': meta_notes})
            df_notes.to_excel(writer, sheet_name='Data Quality Notes', index=False)
            _style_sheet(writer.sheets['Data Quality Notes'], df_notes)

    log(f"[SUCCESS] Report written to {filename}")


# ---------------------------------------------------------------------------
# Orchestration entry point used by both CLI and GUI
# ---------------------------------------------------------------------------

def run_extraction(conn, issue_keys, start_date, end_date, output_path,
                    log=print, progress=None):
    log(f"\nFetching full details for {len(issue_keys)} ticket(s)...")
    issues, changelog_available = fetch_ticket_details(conn, issue_keys, log=log, progress=progress)

    log("Scoring effort and extracting insights...")
    processed, appreciations, my_comments = process_tickets_for_review(
        issues, conn.account_id, changelog_available,
        story_point_field_ids=conn.story_point_field_ids)

    stats = generate_summary_stats(processed)

    sp_fields = conn.story_point_fields
    if sp_fields:
        sp_labels = ', '.join(f['id'] + ' (' + f['name'] + ')' for f in sp_fields)
        sp_note = f"Story points read from: {sp_labels}."
    else:
        sp_note = "No story point field was found on this JIRA instance - all story point values are 0."

    notes = [
        f"Prepared for {conn.display_name} - generated {datetime.now().strftime('%Y-%m-%d %H:%M')}.",
        sp_note,
        f"Window: tickets with created <= {end_date} AND updated >= {start_date}.",
        "Ownership basis is 'Time-weighted' (uses JIRA field-change history) when available, "
        "otherwise 'Estimated' from current assignment only.",
        f"Changelog-based ownership weighting: {'available' if changelog_available else 'NOT available on this JIRA instance - ownership is estimated'}.",
        "Comments/worklogs were re-fetched in full for any ticket where JIRA's search API had truncated them.",
        "Effort Score blends ownership time, comment share, worklog share and creator/reporter "
        "role; categories with no evidence on a ticket (e.g. nobody logged time) are excluded "
        "rather than penalized.",
    ]

    export_to_excel(processed, appreciations, my_comments, stats, output_path,
                     meta_notes=notes, log=log)
    return {'processed': processed, 'stats': stats, 'output_path': output_path}
