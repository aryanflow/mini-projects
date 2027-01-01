"""
Command-line entry point for the JIRA Performance Review Extractor.

For the interactive version (pick projects from a checklist, see progress,
reuse it over and over) run jira_gui.py instead. Both share jira_core.py.
"""

import os

from dotenv import load_dotenv

from jira_core import JiraConnection, discover_projects, run_extraction, default_report_filename


def main():
    load_dotenv()

    jira_url = os.getenv("JIRA_URL", "").strip()
    email = os.getenv("JIRA_EMAIL", "").strip()
    api_token = os.getenv("JIRA_API_TOKEN", "").strip()
    start_date = os.getenv("START_DATE", "2024-01-01").strip()
    end_date = os.getenv("END_DATE", "2024-12-31").strip()
    project_filter = os.getenv("PROJECT_KEYS", "").strip()  # optional, comma-separated

    if not jira_url or not email or not api_token:
        print("ERROR: Set JIRA_URL, JIRA_EMAIL and JIRA_API_TOKEN in your .env file.")
        raise SystemExit(1)

    print("=" * 70)
    print("JIRA PERFORMANCE REVIEW EXTRACTOR")
    print("=" * 70)
    print(f"Date Range: {start_date} to {end_date}")
    print("=" * 70)

    conn = JiraConnection(jira_url, email, api_token)

    print("\nDiscovering your involvement across projects...")
    projects = discover_projects(conn, start_date, end_date)

    if not projects:
        print("\n[WARNING] No tickets found for this date range.")
        raise SystemExit(0)

    print("\nProjects found:")
    for p in projects:
        print(f"  - {p['key']} ({p['name']}): {p['count']} ticket(s)")

    if project_filter:
        wanted = {k.strip().upper() for k in project_filter.split(',') if k.strip()}
        projects = [p for p in projects if p['key'].upper() in wanted]
        print(f"\nFiltered to PROJECT_KEYS={sorted(wanted)}: {sum(p['count'] for p in projects)} ticket(s)")

    issue_keys = [k for p in projects for k in p['issue_keys']]

    output_path = default_report_filename(conn.display_name, start_date, end_date)

    result = run_extraction(conn, issue_keys, start_date, end_date, output_path)

    stats = result['stats']
    print("\n" + "=" * 70)
    print("PERFORMANCE REVIEW SUMMARY")
    print("=" * 70)
    print(f"Total Tickets Involved: {stats.get('Total Tickets', 0)}")
    print(f"  - Resolved: {stats.get('Tickets Resolved', 0)}")
    print(f"  - In Progress: {stats.get('Tickets In Progress', 0)}")
    print(f"Story Points (raw / weighted by actual effort): "
          f"{stats.get('Total Story Points', 0)} / {stats.get('Total Weighted Story Points', 0)}")
    print(f"Average Effort Score: {stats.get('Avg Effort Score', 0)}%")
    print(f"Appreciations Received: {stats.get('Total Appreciations', 0)}")
    print(f"\nEffort band breakdown:")
    for band, count in stats.get('By Effort Band', {}).items():
        print(f"  - {band}: {count}")
    print(f"\n[DONE] Report saved to {output_path}")


if __name__ == "__main__":
    main()
