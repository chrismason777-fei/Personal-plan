# Personal Plan — offline iPad PWA

## Deploy from iPad
1. Unzip the deployment ZIP in Files. Create a GitHub repository in Safari (public is supported on the free plan). Upload all unzipped application files to the repository root using Add file → Upload files. Commit changes.
2. In repository Settings → Pages, select Deploy from a branch, main, /(root), Save. Open the published HTTPS address.
3. In Safari use Share → Add to Home Screen (enable Open as Web App if offered). Launch from the Home Screen while online and wait for Offline cache ready. Import the separate personal-plan-initial.json from Files. Do NOT upload this private JSON to GitHub.
4. Export a backup. Close the app, switch on airplane mode and open it again. Test editing, reopening, export/import and recovery. Keep regular JSON exports in Files; browser storage can be cleared or evicted.

## JSON schema v1
Document: schemaVersion (1), documentId (string), title (string), revision (positive integer), updatedAt (ISO timestamp), nodes (array). Each node has unique stable id, nonempty title and children array. Optional fields: type, notes, agreement (proposed/agreed/rejected), status (not started/in progress/blocked/completed/deferred/not applicable), executionFocus (immediate/foundational/active/upcoming/available/deferred), dependencies (array of existing node IDs, no cycles), targetDate (YYYY-MM-DD), attentionStatus (not assessed/adequate/needs attention/neglected/intentional pause), lastReviewedAt (YYYY-MM-DD), attentionNotes. Optional fields may be null. Array order is display order. Safe nesting limit 150. Unknown fields preserved.

ChatGPT edits: preserve documentId, existing IDs, notes and unknown fields unless explicitly directed otherwise. Generate unique IDs for new nodes. Increment revision, update updatedAt and return full JSON. Do not invent decisions. Import replaces the entire tree after validation and confirmation. Previous document retained in one recovery slot; restoration swaps it with current data. Revision is informational; no conflict resolution or multi-device sync. Avoid simultaneous editing in multiple windows.

## Updates
Keep the same hosting origin and path. Replace assets and increment CACHE name in sw.js for each release. Close all app windows and reopen online to activate the worker (may need another reopen). IndexedDB is not reset by updates; initial.json is only used on first launch. Export before updating. Never commit personal exports to a public repository.

## Methodology
No permanent ranking. Consider urgency, dependencies, opportunity, personal need, control and capacity. Monthly direction, weekly focus and daily choice are manual or via ChatGPT JSON exchanges. Review attention manually, no automated neglect thresholds or quotas.
