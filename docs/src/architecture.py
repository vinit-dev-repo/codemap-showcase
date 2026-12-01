"""Architecture: the parts of codemap, what talks to what, and where code the AI wrote is built and run.

Taken from the code as it is: the map is a Vite page served on 127.0.0.1; vite.config.ts takes calls from that page
only and runs node src/change.ts; the change program starts Claude Code (file tools only), builds offline, starts
the application on a free port of this machine, opens it in Chrome, and starts a database in Docker for the check.
The only calls outside the machine are the AI program's own, and the two a person asks for.
"""
from scene import Scene

c = Scene("architecture", 1240, 776, "codemap: the parts, and where code the AI wrote is built and run")

W, H = 245, 118
X = [38, 338, 626, 914]
ROW1, ROW2 = 100, 270

c.panel(20, 60, 1200, 358, "On this machine")

# Row one: the map, its local service, the tool's own programs, the files they keep.
c.node(X[0], ROW1, W, H, "The map", ["A page on 127.0.0.1 only", "Buttons: ask, accept, reject"], "browser", "input")
c.node(X[1], ROW1, W, H, "Local service", ["Takes calls from the map's page", "Runs one command per button"],
       "plug", "action")
c.node(X[2], ROW1, W, H, "Tool core", ["Reader, change loop, checks", "Plain Node.js programs in src/"],
       "module", "action")
c.node(X[3], ROW1, W, H, "Project and files", ["The project: the code, marked", "changes/ copies, out/ facts"],
       "file", "data")
c.link([(X[0] + W, ROW1 + H / 2), (X[1], ROW1 + H / 2)], "asks", (X[0] + W + 22, ROW1 + H / 2 - 12), None)
c.step(X[0] + W + 22, ROW1 + H / 2 + 24, 1)
c.link([(X[1] + W, ROW1 + H / 2), (X[2], ROW1 + H / 2)], "runs", (X[1] + W + 22, ROW1 + H / 2 - 12), None)
c.step(X[1] + W + 22, ROW1 + H / 2 + 24, 2)
c.link([(X[2] + W, ROW1 + H / 2), (X[3], ROW1 + H / 2)], "files", (X[2] + W + 22, ROW1 + H / 2 - 12), None)
c.step(X[2] + W + 22, ROW1 + H / 2 + 24, 3)

# Row two: what the tool starts for a check. The bus from the tool core reaches each of them.
c.node(X[0], ROW2, W, H, "Build and tests", ["Maven or npm, run offline", "Nothing is downloaded"], "process", "action")
c.node(X[1], ROW2, W, H, "The AI's code, started", ["On a free port, 127.0.0.1", "Gets this machine's environment"],
       "terminal", "error")
c.node(X[2], ROW2, W, H, "Chrome", ["Opens the pages, runs tries", "Signs in as each made-up role"], "browser", "action")
c.store(X[3], ROW2 + 10, W, H - 10, "Database in Docker", ["PostgreSQL, MySQL or Oracle", "Emptied before each start"])

bus = ROW2 - 20
mid_x = X[2] + W / 2
c.line(mid_x, ROW1 + H, mid_x, bus)
c.line(X[0] + W / 2, bus, X[3] + W / 2, bus)
for x in (X[0], X[1], X[2], X[3]):
    cx = x + W / 2
    c.poly_arrow([(cx, bus), (cx, ROW2 - 2)])
c.label(mid_x + 62, bus - 8, "starts and runs", 13)

# Chrome opens the started application.
c.link([(X[2], ROW2 + H / 2), (X[1] + W, ROW2 + H / 2)], "pages", (X[1] + W + 22, ROW2 + H / 2 - 12), None)

# Outside this machine: only the AI program, and the two calls a person asks for.
c.panel(20, 446, 1200, 150, "Outside this machine")
OUT = 482
c.node(X[0], OUT, W, 100, "Claude Code", ["Started by the tool, file tools only", "Project files go to its own service"],
       "cloud", "input")
c.node(X[1], OUT, W, 100, "Public faults list", ["Downloaded only on request", "Names no project or library"],
       "cloud", "input")
c.node(X[2], OUT, W, 100, "Your Git remote", ["Pushed only on request", "Your sign-in, not the tool's"],
       "cloud", "input")

c.note(20, 616, 1200, 140, [
    "The tool keeps no password or key of its own. Plugin files name settings and never hold a value.",
    "The AI program and the started application both get this machine's environment variables,",
    "so anything set there is visible to both. Nothing runs in a closed box yet: code the AI wrote",
    "is built and run on this machine before a person has seen it.",
], title="Secrets, and what the started code can reach")

c.finish("codemap runs on one machine. The map in the browser calls a local service, which runs the change program. "
         "The program keeps the project's files and its own copies, builds the project offline, and starts the "
         "application on a free local port. Chrome opens its pages, and a database server is started in Docker for "
         "the check. Claude Code is started with file tools only and is the one part that talks to its own outside "
         "service. A public faults list and a Git remote are used only when a person asks. The tool keeps no "
         "password or key of its own; the AI program and the code it wrote both run with this machine's environment variables.")
