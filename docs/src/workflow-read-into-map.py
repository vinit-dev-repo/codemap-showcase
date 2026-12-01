"""Workflow: from a project folder to the map, with the gaps the reader could not close.

Order taken from src/read.ts: the folder is walked (build and library folders skipped), the stack is recognised,
each stack reader adds its facts with file and line, the migration SQL and the pages are added, the gaps are
collected, and the facts are written to out/<name>.facts.json for the map. Explanations are merged last.
"""
from scene import Scene

c = Scene("workflow-read-into-map", 1240, 580, "From a project folder to the map")

W, H = 245, 128
X = [20, 338, 656, 974]
TOP, LOW = 80, 290

# Top row, left to right.
c.node(X[0], TOP, W, H, "A project folder", ["Read only: never changed", "Never run, nothing installed"],
       "file", "data")
c.node(X[1], TOP, W, H, "Find the stack", ["Java with Spring, Next.js or Python", "Build and library folders skipped"],
       "process", "action")
c.node(X[2], TOP, W, H, "Read each file", ["Classes, methods, addresses", "Every fact keeps its file and line"],
       "module", "action")
c.node(X[3], TOP, W, H, "Add tables and pages", ["Tables from the migration SQL", "Pages, fields, other systems"],
       "process", "action")

# Bottom row, right to left.
c.node(X[3], LOW, W, H, "Gaps list", ["What could not be read or decided", "Questions for a person to answer"],
       "shield", "decision")
c.node(X[2], LOW, W, H, "Facts file", ["out/<name>.facts.json", "And a summary in plain words"],
       "file", "data")
c.node(X[1], LOW, W, H, "The map", ["Boxes and lines in the browser", "Zoom, search, what connects"],
       "browser", "result")
c.node(X[0], LOW, W, H, "Explanations", ["Fixed rules, no network", "A person's text from explain/"],
       "person", "input")

mid_top, mid_low = TOP + H / 2, LOW + H / 2
for i, label in enumerate(["found", "read", "added"]):
    c.link([(X[i] + W, mid_top), (X[i + 1], mid_top)], label, (X[i] + W + 36, mid_top - 12), None)
    c.step(X[i] + W + 36, mid_top + 24, i + 1)
c.link([(X[3] + W / 2, TOP + H), (X[3] + W / 2, LOW)], "collected", (X[3] + W / 2 + 56, 252), None)
c.step(X[3] + W / 2 - 24, 248, 4)
c.link([(X[3], mid_low), (X[2] + W, mid_low)], "written", (X[3] - 36, mid_low - 12), None)
c.step(X[3] - 36, mid_low + 24, 5)
c.link([(X[2], mid_low), (X[1] + W, mid_low)], "shown", (X[2] - 36, mid_low - 12), None)
c.step(X[2] - 36, mid_low + 24, 6)
c.link([(X[0] + W, mid_low), (X[1], mid_low)], "merged", (X[0] + W + 36, mid_low - 12), None, dashed=True)

c.note(20, 458, 1200, 104, [
    "The reader never runs the project, never installs a library and never writes into the project folder.",
    "Its only output is the tool's own out/ folder. A gap is a question for a person, kept until it is answered.",
    "Explanations are made by fixed rules on this machine. A person's or an approved AI's text is merged from explain/.",
], title="Where it stops by design")

c.finish("A project folder is walked and its stack recognised. Each stack reader adds classes, methods, addresses "
         "and jobs, each with its file and line. Tables come from the migration SQL and pages from the screen "
         "code. The gaps the reader could not close are listed, and the facts are written to a file that the map "
         "draws in the browser. Fixed rules write plain explanations; a person's text is merged from a folder of "
         "its own. The reader never runs the project or changes it.")
