"""Workflow: from a request on the map to an accepted or rejected change.

Order taken from src/change.ts: "ask" keeps the request; "build" keeps a copy of the code, starts the AI with
file tools only, hashes the tree, builds and tests offline, starts the application and calls it, then reads the
code again. Accept refuses when the tree differs from the hash taken at the check; reject puts the copy back.
"""
from scene import Scene

c = Scene("workflow-change-loop", 1240, 600, "From a request on the map to a change you accept or reject")

W, H = 245, 128
X = [20, 338, 656, 974]
TOP, LOW = 80, 290

# Top row, left to right.
c.node(X[0], TOP, W, H, "Ask for a change", ["A box on the map, in words", "Or a drawing: page, table, address"],
       "person")
c.node(X[1], TOP, W, H, "Keep a copy", ["The code as it is now", "Kept in the tool's changes folder"],
       "file", "data")
c.node(X[2], TOP, W, H, "AI writes the code", ["Claude Code, on this machine", "File tools only: no command line"],
       "terminal", "action")
c.node(X[3], TOP, W, H, "Build and run the tests", ["Offline: nothing is downloaded", "The project's own test suite"],
       "process", "action")

# Bottom row, right to left, so the path reads as one loop.
c.node(X[3], LOW, W, H, "Start and try it", ["On 127.0.0.1 only", "Pages, tries, one sign-in per role"],
       "browser", "action")
c.node(X[2], LOW, W, H, "Other checks", ["Old data, personal data", "Other systems: stand-ins"],
       "shield", "action")
c.node(X[1], LOW, W, H, "Show what changed", ["The code is read again", "The map marks what changed"],
       "module", "result")
c.node(X[0], LOW, W, H, "Accept or reject", ["A person decides", "Accept: one Git commit, if kept"],
       "person", "decision")

mid_top, mid_low = TOP + H / 2, LOW + H / 2
for i, label in enumerate(["copy", "written", "built"]):
    c.link([(X[i] + W, mid_top), (X[i + 1], mid_top)], label, (X[i] + W + 36, mid_top - 12), None)
    c.step(X[i] + W + 36, mid_top + 24, i + 1)
c.link([(X[3] + W / 2, TOP + H), (X[3] + W / 2, LOW)], "checked", (X[3] + W / 2 + 44, 252), None)
c.step(X[3] + W / 2 - 24, 248, 4)
for n, (i, label) in enumerate([(3, "started"), (2, "shown"), (1, "decided")], start=5):
    c.link([(X[i], mid_low), (X[i - 1] + W, mid_low)], label, (X[i] - 36, mid_low - 12), None)
    c.step(X[i] - 36, mid_low + 24, n)

# A failed check goes back to the AI, by a person's choice or on automatic (at most 3 rounds, 6 dollars).
c.link([(X[1] + W / 2, LOW), (X[1] + W / 2, 246), (X[2] + W / 2, 246), (X[2] + W / 2, TOP + H)],
       "a check failed: again", (X[1] + W / 2 + 150, 240), None, dashed=True)

c.note(20, 458, 1200, 122, [
    "The tool never accepts a change by itself. Accept and reject are a person's decisions.",
    "A failed check waits for a person. On automatic, the AI is started again at most 3 times and within 6 dollars of",
    "AI cost in all, unless the person chose other limits. Each start is kept in the change's log.",
    "Accept refuses if any file changed after the checks ran. Reject puts the copy back as it was.",
], title="Where it stops by design")

c.finish("A person asks for a change on a box of the map. The tool keeps a copy of the code, and Claude Code writes "
         "the change with file tools only. The tool then hashes the tree, builds and tests it offline, starts the "
         "application and calls it, and reads the code again so that the map shows what changed. A failed check "
         "waits for a person, or goes back to the AI on automatic within set limits. Accept is a person's decision "
         "and refuses if the code changed after the checks; reject puts the copy back.")
