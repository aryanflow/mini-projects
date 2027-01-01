"""
Desktop GUI for the JIRA Performance Review Extractor.

Workflow: enter/confirm credentials -> set a date range -> "Discover Projects"
(shows every project you touched, with ticket counts, most-active first) ->
tick the ones you want (or Select All) -> "Extract Selected" -> a formatted
Excel report is produced with an effort/ownership score per ticket.
"""

import os
import queue
import threading
from datetime import date
from tkinter import (
    Tk, StringVar, BooleanVar, Canvas, filedialog, messagebox,
)
from tkinter import ttk
from tkinter.scrolledtext import ScrolledText

from dotenv import load_dotenv, set_key, find_dotenv

from jira_core import JiraConnection, discover_projects, run_extraction, default_report_filename

try:
    import ttkbootstrap as tb
    _HAS_BOOTSTRAP = True
except ImportError:
    _HAS_BOOTSTRAP = False


ENV_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.env')


class JiraExtractorApp:
    def __init__(self, root):
        self.root = root
        self.root.title("JIRA Performance Review Extractor")
        self.root.geometry("920x720")
        self.root.minsize(820, 640)

        self.msg_queue = queue.Queue()
        self.conn = None
        self.projects = []
        self.project_vars = {}
        self.last_output_path = None
        self._busy = False

        load_dotenv(ENV_PATH)
        self._build_ui()
        self.root.after(100, self._drain_queue)

    # ------------------------------------------------------------------
    # UI construction
    # ------------------------------------------------------------------
    def _build_ui(self):
        pad = {'padx': 10, 'pady': 6}

        conn_frame = ttk.LabelFrame(self.root, text="JIRA Connection")
        conn_frame.pack(fill='x', **pad)

        self.url_var = StringVar(value=os.getenv("JIRA_URL", ""))
        self.email_var = StringVar(value=os.getenv("JIRA_EMAIL", ""))
        self.token_var = StringVar(value=os.getenv("JIRA_API_TOKEN", ""))
        self.show_token = BooleanVar(value=False)

        ttk.Label(conn_frame, text="JIRA URL").grid(row=0, column=0, sticky='w', padx=6, pady=4)
        ttk.Entry(conn_frame, textvariable=self.url_var, width=45).grid(row=0, column=1, columnspan=2, sticky='we', padx=6)

        ttk.Label(conn_frame, text="Email").grid(row=1, column=0, sticky='w', padx=6, pady=4)
        ttk.Entry(conn_frame, textvariable=self.email_var, width=45).grid(row=1, column=1, columnspan=2, sticky='we', padx=6)

        ttk.Label(conn_frame, text="API Token").grid(row=2, column=0, sticky='w', padx=6, pady=4)
        self.token_entry = ttk.Entry(conn_frame, textvariable=self.token_var, width=45, show='*')
        self.token_entry.grid(row=2, column=1, sticky='we', padx=6)
        ttk.Checkbutton(conn_frame, text="show", variable=self.show_token,
                        command=self._toggle_token_visibility).grid(row=2, column=2, sticky='w')

        ttk.Button(conn_frame, text="Save to .env", command=self._save_env).grid(row=0, column=3, rowspan=3, padx=10)
        conn_frame.columnconfigure(1, weight=1)

        date_frame = ttk.LabelFrame(self.root, text="Date Range")
        date_frame.pack(fill='x', **pad)

        default_start = f"{date.today().year}-01-01"
        default_end = date.today().isoformat()
        self.start_var = StringVar(value=os.getenv("START_DATE", default_start))
        self.end_var = StringVar(value=os.getenv("END_DATE", default_end))

        ttk.Label(date_frame, text="Start (YYYY-MM-DD)").grid(row=0, column=0, sticky='w', padx=6, pady=4)
        ttk.Entry(date_frame, textvariable=self.start_var, width=15).grid(row=0, column=1, sticky='w', padx=6)
        ttk.Label(date_frame, text="End (YYYY-MM-DD)").grid(row=0, column=2, sticky='w', padx=6, pady=4)
        ttk.Entry(date_frame, textvariable=self.end_var, width=15).grid(row=0, column=3, sticky='w', padx=6)

        self.discover_btn = ttk.Button(date_frame, text="Discover Projects", command=self._on_discover)
        self.discover_btn.grid(row=0, column=4, padx=14)

        proj_frame = ttk.LabelFrame(self.root, text="Projects (tick the ones to include)")
        proj_frame.pack(fill='both', expand=True, **pad)

        toolbar = ttk.Frame(proj_frame)
        toolbar.pack(fill='x', padx=6, pady=(6, 0))
        ttk.Button(toolbar, text="Select All", command=lambda: self._set_all(True)).pack(side='left', padx=4)
        ttk.Button(toolbar, text="Select None", command=lambda: self._set_all(False)).pack(side='left', padx=4)
        self.project_summary_var = StringVar(value="No projects discovered yet.")
        ttk.Label(toolbar, textvariable=self.project_summary_var).pack(side='left', padx=12)

        canvas_holder = ttk.Frame(proj_frame)
        canvas_holder.pack(fill='both', expand=True, padx=6, pady=6)
        self.canvas = Canvas(canvas_holder, borderwidth=0, highlightthickness=0, height=160)
        scrollbar = ttk.Scrollbar(canvas_holder, orient='vertical', command=self.canvas.yview)
        self.checklist_frame = ttk.Frame(self.canvas)
        self.checklist_frame.bind('<Configure>', lambda e: self.canvas.configure(scrollregion=self.canvas.bbox('all')))
        self.canvas.create_window((0, 0), window=self.checklist_frame, anchor='nw')
        self.canvas.configure(yscrollcommand=scrollbar.set)
        self.canvas.pack(side='left', fill='both', expand=True)
        scrollbar.pack(side='right', fill='y')

        action_frame = ttk.Frame(self.root)
        action_frame.pack(fill='x', **pad)
        self.extract_btn = ttk.Button(action_frame, text="Extract Selected -> Excel",
                                       command=self._on_extract, state='disabled')
        self.extract_btn.pack(side='left')
        self.open_btn = ttk.Button(action_frame, text="Open Report", command=self._open_report, state='disabled')
        self.open_btn.pack(side='left', padx=8)

        self.progress = ttk.Progressbar(self.root, mode='determinate')
        self.progress.pack(fill='x', **pad)

        log_frame = ttk.LabelFrame(self.root, text="Log")
        log_frame.pack(fill='both', expand=True, **pad)
        self.log_box = ScrolledText(log_frame, height=12, state='disabled', wrap='word')
        self.log_box.pack(fill='both', expand=True, padx=6, pady=6)

    def _toggle_token_visibility(self):
        self.token_entry.config(show='' if self.show_token.get() else '*')

    # ------------------------------------------------------------------
    # Logging / thread-safe UI updates
    # ------------------------------------------------------------------
    def _log(self, message):
        self.msg_queue.put(('log', message))

    def _progress(self, current, total):
        self.msg_queue.put(('progress', (current, total)))

    def _drain_queue(self):
        try:
            while True:
                kind, payload = self.msg_queue.get_nowait()
                if kind == 'log':
                    self.log_box.configure(state='normal')
                    self.log_box.insert('end', payload + '\n')
                    self.log_box.see('end')
                    self.log_box.configure(state='disabled')
                elif kind == 'progress':
                    current, total = payload
                    if total:
                        self.progress.configure(mode='determinate', maximum=total, value=current)
                    else:
                        self.progress.configure(mode='indeterminate')
                elif kind == 'projects_ready':
                    self._populate_projects(payload)
                elif kind == 'extract_done':
                    self._on_extract_done(payload)
                elif kind == 'error':
                    self._set_busy(False)
                    messagebox.showerror("Error", payload)
        except queue.Empty:
            pass
        self.root.after(100, self._drain_queue)

    def _set_busy(self, busy):
        self._busy = busy
        state = 'disabled' if busy else 'normal'
        self.discover_btn.configure(state=state)
        self.extract_btn.configure(state=('disabled' if busy else ('normal' if self.projects else 'disabled')))

    # ------------------------------------------------------------------
    # Credentials
    # ------------------------------------------------------------------
    def _save_env(self):
        path = ENV_PATH if os.path.exists(ENV_PATH) else find_dotenv(usecwd=True) or ENV_PATH
        if not os.path.exists(path):
            open(path, 'a').close()
        set_key(path, "JIRA_URL", self.url_var.get().strip())
        set_key(path, "JIRA_EMAIL", self.email_var.get().strip())
        set_key(path, "JIRA_API_TOKEN", self.token_var.get().strip())
        set_key(path, "START_DATE", self.start_var.get().strip())
        set_key(path, "END_DATE", self.end_var.get().strip())
        messagebox.showinfo("Saved", f"Credentials saved to {path}")

    def _connect(self):
        return JiraConnection(
            self.url_var.get().strip(), self.email_var.get().strip(),
            self.token_var.get().strip(), log=self._log,
        )

    # ------------------------------------------------------------------
    # Discover projects
    # ------------------------------------------------------------------
    def _on_discover(self):
        if self._busy:
            return
        if not all([self.url_var.get().strip(), self.email_var.get().strip(), self.token_var.get().strip()]):
            messagebox.showwarning("Missing info", "Enter JIRA URL, email and API token first.")
            return
        self._set_busy(True)
        self.project_summary_var.set("Discovering...")
        threading.Thread(target=self._discover_worker, daemon=True).start()

    def _discover_worker(self):
        try:
            self.conn = self._connect()
            self._progress(0, None)
            projects = discover_projects(self.conn, self.start_var.get().strip(),
                                          self.end_var.get().strip(), log=self._log,
                                          progress=self._progress)
            self.msg_queue.put(('projects_ready', projects))
        except Exception as e:
            self.msg_queue.put(('error', f"Discovery failed:\n{e}"))
        finally:
            self._progress(0, 1)

    def _populate_projects(self, projects):
        self.projects = projects
        for child in self.checklist_frame.winfo_children():
            child.destroy()
        self.project_vars = {}

        if not projects:
            ttk.Label(self.checklist_frame, text="No tickets found for this date range.").pack(anchor='w')
            self.project_summary_var.set("No projects found.")
        else:
            for p in projects:
                var = BooleanVar(value=True)
                label = f"{p['key']} - {p['name']}  ({p['count']} tickets)"
                ttk.Checkbutton(self.checklist_frame, text=label, variable=var).pack(anchor='w', padx=4, pady=2)
                self.project_vars[p['key']] = var
            total = sum(p['count'] for p in projects)
            self.project_summary_var.set(f"{len(projects)} project(s), {total} ticket(s) total.")

        self._set_busy(False)

    def _set_all(self, value):
        for var in self.project_vars.values():
            var.set(value)

    # ------------------------------------------------------------------
    # Extract
    # ------------------------------------------------------------------
    def _on_extract(self):
        if self._busy or not self.projects:
            return
        selected_keys = {k for k, v in self.project_vars.items() if v.get()}
        if not selected_keys:
            messagebox.showwarning("Nothing selected", "Tick at least one project first.")
            return

        default_name = default_report_filename(
            self.conn.display_name, self.start_var.get().strip(), self.end_var.get().strip())
        output_path = filedialog.asksaveasfilename(
            defaultextension=".xlsx", initialfile=default_name,
            filetypes=[("Excel workbook", "*.xlsx")],
        )
        if not output_path:
            return

        issue_keys = [k for p in self.projects if p['key'] in selected_keys for k in p['issue_keys']]
        self._set_busy(True)
        self.progress.configure(mode='determinate', maximum=len(issue_keys) or 1, value=0)
        threading.Thread(target=self._extract_worker,
                          args=(issue_keys, output_path), daemon=True).start()

    def _extract_worker(self, issue_keys, output_path):
        try:
            result = run_extraction(
                self.conn, issue_keys, self.start_var.get().strip(), self.end_var.get().strip(),
                output_path, log=self._log, progress=self._progress,
            )
            self.msg_queue.put(('extract_done', result))
        except Exception as e:
            self.msg_queue.put(('error', f"Extraction failed:\n{e}"))

    def _on_extract_done(self, result):
        self._set_busy(False)
        self.last_output_path = result['output_path']
        self.open_btn.configure(state='normal')
        stats = result['stats']
        messagebox.showinfo(
            "Done",
            f"Report saved:\n{result['output_path']}\n\n"
            f"Total tickets: {stats.get('Total Tickets', 0)}\n"
            f"Average effort score: {stats.get('Avg Effort Score', 0)}%\n"
            f"Appreciations received: {stats.get('Total Appreciations', 0)}",
        )

    def _open_report(self):
        if self.last_output_path and os.path.exists(self.last_output_path):
            os.startfile(self.last_output_path)


def main():
    if _HAS_BOOTSTRAP:
        root = tb.Window(themename="flatly")
    else:
        root = Tk()
        try:
            ttk.Style().theme_use('clam')
        except Exception:
            pass
    JiraExtractorApp(root)
    root.mainloop()


if __name__ == "__main__":
    main()
