# Report Scheduling Engine

This is a self-contained Node.js report engine that:

- loads a JSON dataset
- builds a summary report
- exports the report to PDF
- sends the PDF by email through SMTP, or saves an `.eml` file when SMTP is not configured
- can run once or keep scheduling reports on a timer

## Quick Start

1. Generate the large sample dataset:

```bash
npm run generate:data
```

2. Run the report once:

```bash
npm start
```

3. Keep the scheduler running:

```bash
npm run schedule
```

## Output

Generated files are written to `output/`:

- `*.pdf` for the report
- `*.json` for the structured report data
- `*.txt` for a plain text version
- `outbox/*.eml` when email is requested but SMTP is not configured

## Configuration

You can use `.env` or environment variables. A sample file is included as `.env.example`.

Important values:

- `DATASET_PATH`: path to the JSON dataset
- `OUTPUT_DIR`: where generated reports are written
- `SCHEDULE_MODE`: `interval` or `daily`
- `SCHEDULE_EVERY_MINUTES`: interval mode frequency
- `SCHEDULE_TIME`: daily mode time in `HH:MM`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`
- `MAIL_FROM`, `MAIL_TO`, `MAIL_CC`, `MAIL_SUBJECT`
- `NO_EMAIL=true` disables email sending

## Dataset Shape

The engine accepts either:

- an array of records
- an object with a `records` array

Each record should contain:

- `id`
- `date`
- `region`
- `product`
- `channel`
- `units`
- `revenue`
- `cost`

## Test

Run a smoke test that loads the large dataset and writes a PDF:

```bash
npm test
```

## MIT License

Copyright (c) 2026 AJLI Nawfal

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
