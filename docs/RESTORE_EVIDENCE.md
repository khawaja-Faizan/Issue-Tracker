# Backup/restore demonstration evidence

**Status: DATABASE-LEVEL RESTORE VERIFIED. Application-level recovery checks remain pending.**

## Demonstration

- Date: 18 November 2026.
- Source: `zartash_dev` on the configured Atlas cluster.
- Isolated restore destination: `zartash_restore_dev`.
- Tools: MongoDB Database Tools `100.20.1` (`mongodump` and `mongorestore`).
- Backup interval in user-provided logs: 14:41:10–14:41:11 PKT (UTC+05:00).
- Read-only database verification: 09:55:10 UTC / 14:55:10 PKT.
- Backup archive: `backups/restore-demo/dev.archive.gz` (private and Git-ignored).
- Archive size: 38605 bytes.
- Archive SHA-256: `3dbeac112e9bd0f14c8c552a2cc1f69c723e9bbb33181a560f279399db1bbda0`.

The owner ran the backup and restore commands. The first restore failed because the database account lacked `listCollections` access to the destination; its summary reported zero restored documents. The owner then granted database-scoped `readWrite` access and reran the restore. The final terminal response was not directly accessible to the assistant; successful recovery was independently checked with read-only Atlas queries. No source database records were changed by those verification queries.

## Commands used

Run from the repository root using the installed tools directory. The private YAML configuration contains the connection URI and is not included in this evidence.

```bash
/Users/selteq/Documents/Faizan/projects/mongodb-database-tools-macos-x86_64-100.20.1/bin/mongodump \
  --config=backups/restore-demo/backup.yml \
  --db=zartash_dev \
  --archive=backups/restore-demo/dev.archive.gz \
  --gzip
```

```bash
/Users/selteq/Documents/Faizan/projects/mongodb-database-tools-macos-x86_64-100.20.1/bin/mongorestore \
  --config=backups/restore-demo/backup.yml \
  --archive=backups/restore-demo/dev.archive.gz \
  --gzip \
  --nsInclude='zartash_dev.*' \
  --nsFrom='zartash_dev.*' \
  --nsTo='zartash_restore_dev.*' \
  --stopOnError
```

The namespace mapping restores into the separate recovery database. No `--drop` was used. These are evidence of the executed steps, not instructions to rerun into an already populated destination.

## Count comparison

Expected counts come from the owner's backup log. Actual counts were independently queried from `zartash_restore_dev` on the date above.

| Collection         | Expected in backup | Actual restored | Result    |
| ------------------ | -----------------: | --------------: | --------- |
| users              |                  3 |               3 | Match     |
| organisations      |                  2 |               2 | Match     |
| tickets            |                  5 |               5 | Match     |
| ticketactivities   |                 15 |              15 | Match     |
| notifications      |                  7 |               7 | Match     |
| ticketimages       |                  2 |               2 | Match     |
| sessions           |                  2 |               2 | Match     |
| accountactivations |                  0 |               0 | Match     |
| zartash_dev        |                  0 |               0 | Match     |
| zartash_dev_user   |                  0 |               0 | Match     |
| **Total**          |             **36** |          **36** | **Match** |

Both empty `zartash_dev`/`zartash_dev_user` collections were present in the source backup log and recovered without modification; they are not application models. No cleanup was performed.

Additional read-only checks found **zero activity records without a parent ticket** and **zero attachments without a parent ticket**. These checks confirm record counts and parent relationships; they do not establish byte-for-byte equivalence of all documents or successful application recovery.

## Remaining application verification

- [ ] Select a known recovered request and compare its content with the expected case.
- [ ] Run a temporary local application against the restored copy and verify admin/client login.
- [ ] Open the recovered request, its history and an attachment.
- [ ] Verify that client users cannot see internal notes or another company's requests/files.
- [ ] Capture sanitised screenshots or terminal evidence without connection strings, passwords, tokens or private customer content.

Do not describe these remaining checks as passed until they have been executed. No staging recovery, destructive database operations or staging writes were performed in this demonstration.
