# Schedule (apps.audio1975.com/schedule)

Office and tech schedule app. Version 12-24-26C.

- **Office** (`#office`): week planner by person and day, drag jobs to move them, Needs scheduling, Who's free, Right now, Heads up, Rain day, Shop TV.
- **Tech** (`#tech`): your day, On my way / I'm here / Done, tasks, grab-from-the-shop list, notes to the office, running late, need a part, come back, week, time off.

It reads and writes the Projects board's own data. The board isn't changed: this page uses the sign-in key the board's phone app keeps on this address (`abp.phone`) and calls the board's existing functions (`bootFast`, `sync`, `saveMany`, `submitTimeOff`, `decideTimeOff`). The board checks every call against the person's role, the same as on the board.

What it writes: work order day, time, crew, title, getting-in notes and crew notes (office); check-in and check-out in the Site Log, work order status, task done, bring-list done (tech). Extra fields the board ignores: `onway`, `fieldLog`, `lateMin`/`lateAt`, `clientConfirmed`, `outdoor`, `returnHandled`.

Close-outs (report, photos, materials) stay on the board: Done here checks the tech out and links to the work order there.

Without a board key it offers Email me my setup link, paste a setup link, or sample data (kept on that device only).
