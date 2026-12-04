# HSK MCP Server

A remote [Model Context Protocol](https://modelcontextprotocol.io) (MCP) server that gives AI assistants structured access to the complete HSK Chinese vocabulary dataset. It exposes 13 tools and 9 resources covering word lookup, transcription conversion, frequency analysis, study set generation, stroke order, and more.

**10,896 headwords / 11,978 pronunciation forms / HSK 3.0 levels 1-9 (2025 syllabus)**

> HSK 3.0 has 9 levels. Levels 1-6 are individual levels; levels 7-9 are grouped as a single advanced band. In this database, levels 7-9 are stored as level 7.

## What is this?

MCP is an open protocol that lets AI assistants (like Claude) call external tools and read external data in a standardized way. This server turns the HSK vocabulary into a set of tools that any MCP-compatible client can use.

When you connect this server to Claude (or any MCP client), the AI can look up Chinese words, search by meaning, find homophones, suggest study vocabulary, and more — all backed by a real database instead of relying on training data.

## Connecting to the server

The MCP endpoint URL is:

```
https://hsk-mcp.linsnotes.com/mcp
```

No API key or authentication is required. The server is publicly accessible and free to use.

### Claude Desktop (Custom Connector — recommended)

The easiest way is to add it as a custom connector directly in the Claude Desktop UI:

1. Open `Settings` from the sidebar, then go to the `Connectors` tab.
2. Click `Add custom connector`.
3. Fill in:
   - **Name:** `HSK`
   - **Remote MCP server URL:** `https://hsk-mcp.linsnotes.com/mcp`
4. Save. The HSK tools become available in all new conversations.

### Claude Desktop (config file)

Alternatively, add to your `claude_desktop_config.json`:

- Open Developer Settings: Click your `profile` in the sidebar, select `Settings`, then go to the `Developer` tab.
- Edit Config: Click the `Edit Config` button to open your `claude_desktop_config.json` file.
- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows: `%APPDATA%\Claude\claude_desktop_config.json`
- Add Server Details: Add your server configuration under the `mcpServers` key:

```json
{
  ...
  "mcpServers": {
    "hsk": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://hsk-mcp.linsnotes.com/mcp"]
    }
  }
  ...
}
```

Restart Claude Desktop after saving. The HSK tools will be available in all conversations.

### Claude Code (CLI)

```bash
claude mcp add hsk --transport http https://hsk-mcp.linsnotes.com/mcp
```

This registers the server in `~/.claude.json`. Every new Claude Code session will connect to it and have access to all 13 tools. To remove it later: `claude mcp remove hsk`.

### Cursor

Settings → MCP → Add new MCP server:

- **Name:** `hsk`
- **Type:** Streamable HTTP
- **URL:** `https://hsk-mcp.linsnotes.com/mcp`

### Other MCP clients

Use the Streamable HTTP transport with the URL above. No headers or auth required.

### Verify the server is running

```bash
# Health check
curl https://hsk-mcp.linsnotes.com/healthz
# → {"ok":true}

# MCP discovery
curl https://hsk-mcp.linsnotes.com/.well-known/mcp.json
# → {"name":"hsk-mcp","description":"...","url":"https://hsk-mcp.linsnotes.com/mcp",...}
```

## What you can ask

Once connected, just talk to your AI assistant naturally. The assistant will call the right tools automatically. Examples:

- "Look up 翻译 — show me the pinyin, traditional form, meanings, and part of speech"
- "What HSK level is 改革? Include its frequency rank"
- "Find Chinese words meaning 'recommend' — show results as a table with pinyin and HSK level"
- "Show me HSK level 3 words with the 口 radical, formatted as a numbered list with pinyin and meanings"
- "Give me 5 polyphones (characters with multiple readings) with all their pronunciations and meanings"
- "What's the frequency rank and rarity class of 准备?"
- "Convert 互联网 to all transcription systems: pinyin, Wade-Giles, Bopomofo, and Romatzyh"
- "Build me an HSK 3 study set as a markdown table with columns: word, pinyin, part of speech, and meaning"
- "I know 外卖, 高铁, and 请客 — suggest what I should learn next at HSK 3, include frequency rank"
- "Compare 聪明 and 简历 side by side — show frequency, HSK level, part of speech, and all meanings"
- "What classifier (measure word) goes with 航班?"
- "How do I write 你好?"
- "I want to practise writing 学习"

> **Tip:** Each tool returns rich structured data (pinyin, traditional characters, part of speech, frequency rank, HSK levels, transcriptions, meanings, classifiers). The AI decides what to show based on your prompt — so **be specific about what fields and format you want**. For example, "give me HSK 2 words" will return a basic list, but "give me HSK 2 words as a table with pinyin, part of speech, and meaning" will produce a much more useful result.

## Tools

### Lookup

| Tool                     | Description                                                                                                      | Input  |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------- | ------ |
| `hsk_lookup`             | Look up a word by simplified, traditional, or pinyin. Returns all forms with meanings, frequency, and HSK level. | `word` |
| `hsk_frequency`          | Get frequency ranking and rarity class for a word (1 = most common).                                             | `word` |
| `hsk_convert_script`     | Show a word in all 5 transcription systems: pinyin, numeric, Wade-Giles, Bopomofo, Romatzyh.                     | `word` |
| `hsk_classifier`         | Find the measure word(s) for a noun.                                                                             | `word` |
| `hsk_convert_characters` | Convert between simplified and traditional characters. Returns both scripts with pinyin and meanings.            | `word` |

### Search & filter (paginated)

| Tool                   | Description                                                                                   | Input                |
| ---------------------- | --------------------------------------------------------------------------------------------- | -------------------- |
| `hsk_search_meaning`   | Full-text search by English meaning, ranked by relevance.                                     | `query`, `cursor?`   |
| `hsk_words_by_radical` | Find all words sharing a radical, ordered by frequency.                                       | `radical`, `cursor?` |
| `hsk_polyphones`       | List characters with multiple pronunciations (多音字).                                        | `cursor?`            |
| `hsk_homophones`       | Find words sharing the same pinyin (homophones). Accepts tone marks, numbers, or plain ASCII. | `pinyin`, `cursor?`  |

### Study tools (paginated)

| Tool                 | Description                                                    | Input                         |
| -------------------- | -------------------------------------------------------------- | ----------------------------- |
| `hsk_build_study_set`| Build a study set for a level, ordered by frequency.           | `level`, `cursor?`            |
| `hsk_suggest_next`   | Suggest next words to learn, excluding words you already know. | `level`, `known[]`, `cursor?` |

### Comparison

| Tool           | Description                                                             | Input     |
| -------------- | ----------------------------------------------------------------------- | --------- |
| `hsk_compare`  | Compare 2-5 words side by side (frequency, levels, meanings, radicals). | `words[]` |

### Writing (interactive view)

| Tool               | Description                                                                                          | Input  |
| ------------------ | ---------------------------------------------------------------------------------------------------- | ------ |
| `hsk_how_to_write` | Show how to write one or more characters, stroke by stroke, in an interactive view inside the chat.  | `text` |

`hsk_how_to_write` opens a view in clients that support [MCP Apps](https://github.com/modelcontextprotocol/ext-apps), such as Claude and ChatGPT:

You do not need to say "stroke" for the assistant to use it: asking how to write a character or word, or to practise writing it, is enough. Asking about stroke order works too.

- **Watch:** the characters are drawn one after another. You can pause, resume, replay, or tap a character to jump to it.
- **Practice:** you draw each stroke with a finger or the mouse. A correct stroke shows green, a wrong one red, and after three wrong tries the stroke is shown as a hint.
- **Full screen:** on a phone, practice asks for full screen, because a finger dragged over a view inside the chat scrolls the chat.

It takes any text and picks out the Chinese characters, simplified or traditional, up to 30 per call. The characters do not have to be in the HSK lists. In a client without MCP Apps the tool returns only a short text and no view.

**Notes:**

- Tool names use underscores (`hsk_lookup`) instead of dot notation (`hsk.lookup`) for compatibility with Claude Desktop, which only allows `[a-zA-Z0-9_-]` in tool names.
- `level` is an HSK 3.0 level from 1 to 7, where 7 stands for the 7-9 band.
- The syllabus lists 71 words at more than one level, one sense at each: 好 is hǎo (good) at level 1 and hào (to like) at level 5. Such a word appears in the study set and the list of every level it belongs to. In results, `levels` gives them all, such as `[1, 5]`, and `level` is the lowest.
- Paginated tools return 20 results per page with a `next_cursor` for fetching more.
- All meanings are in English.

## Resources

The server also exposes MCP resources — read-only data the client can fetch directly without calling a tool:

| URI                                     | Description                                                        |
| --------------------------------------- | ------------------------------------------------------------------ |
| `hsk://meta`                            | Server metadata: dataset version, tool count, headword/form counts |
| `hsk://level/1` through `hsk://level/7` | Full vocabulary list for each HSK 3.0 level                        |
| `ui://hsk/stroke-order/v2.html`         | The interactive view that `hsk_how_to_write` opens (HTML)          |

**How to use resources:** MCP clients can read these URIs to get bulk data. Unlike tools (which the AI calls on your behalf), resources are fetched as context. For example:

- `hsk://meta` — useful for checking the dataset version and total word count
- `hsk://level/3` — returns the full HSK 3 vocabulary (499 words) with pinyin and meanings, which the AI can use as reference material for a study session

Resources return brief word data (simplified, pinyin, meanings, HSK level). For full details on a specific word (part of speech, transcriptions, frequency rank, classifiers), use the tools instead.

## Prompts

The server provides pre-built prompts — guided interaction patterns that MCP clients can offer to users:

| Prompt | Description | Input |
| --- | --- | --- |
| `hsk-study-session` | Start a guided HSK study session. Builds a study set for your level, lets you exclude words you already know, and presents vocabulary as a structured table. | `level` |
| `hsk-word-deep-dive` | Get comprehensive details about a Chinese word: all transcription systems, frequency rank, part of speech, classifiers, and homophones. | `word` |

In clients that support prompts (like Claude Desktop), these appear as selectable templates. Pick one, fill in the input, and the AI runs through a structured workflow using the right tools automatically.

## Data coverage

Each word entry includes:

- **Simplified and traditional** characters
- **5 transcription systems**: pinyin (tone marks), numeric (tone numbers), Wade-Giles, Bopomofo/Zhuyin, Gwoyeu Romatzyh
- **English meanings** and **measure words** (classifiers)
- **Radical** (部首)
- **HSK 3.0 level** (1-6, and 7 for the 7-9 band), following the 2025 syllabus; a word taught at several levels lists them all
- **Frequency rank** among HSK vocabulary (1 = most common). The ranking is approximate: the frequency values are inherited from the upstream dataset and have not been checked against a corpus here. 879 words have no usable value and therefore no rank, so they come last in lists ordered by frequency
- **Level and frequency:** higher levels contain less common words on average, but the levels overlap. The syllabus chooses words for teaching, so level 1 has some uncommon words (汉字, 包子) and the 7-9 band has some very common ones (非, 报)
- **Part of speech** tags
- **Multiple pronunciation forms** for polyphones (e.g. 好 = hǎo / hào)

Dataset: `complete.json`, maintained in this repository. It holds the HSK 3.0 vocabulary of the 2025 syllabus, in a file format based on [drkameleon/complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary) (MIT). See [Attribution](#attribution).

## How it works

```
MCP Client (Claude, Cursor, etc.)
        |
        | Streamable HTTP (POST/GET /mcp)
        v
+---------------------------+
|  Cloudflare Worker        |
|  +---------+-----------+  |
|  | CORS    | Rate limit|  |
|  +---------+-----------+  |
|  | MCP Protocol Handler |  |
|  |  - 13 tools          |  |
|  |  - 9 resources       |  |
|  +----------+-----------+  |
|             |              |
|         D1 (SQLite)        |
|  10,896 headwords          |
|  11,978 forms              |
|  3 FTS5 indexes            |
+---------------------------+
```

1. The client sends a standard MCP request over Streamable HTTP
2. The Worker validates the request, checks rate limits (30 req/min per IP)
3. The MCP handler routes to the right tool
4. The tool queries Cloudflare D1 (SQLite at the edge) using prepared statements
5. Results are shaped into a clean JSON response with dataset version metadata

`hsk_how_to_write` is the exception: it reads nothing from D1. It returns the characters to draw, and the client loads the view from the server and shows it. The view downloads the stroke data for each character from this server, which serves it as static files (`/stroke-data/…`), in the user's browser.

## Database design

### Tables

The database has three tables and three search indexes:

**`headwords`** — one row per word (10,896 rows). Holds properties of the word itself: simplified characters (unique key), radical, frequency rank, HSK level, parts of speech. These don't change across pronunciations.

**`headword_levels`** — one row per level a word is listed at (10,968 rows). Most words have one row. The 71 words the syllabus teaches at two or three levels have one for each, which is how a level's list finds all of its words. `headwords.level` keeps only the lowest level, for display.

**`forms`** — one row per pronunciation (11,978 rows). A word can have multiple pronunciations (polyphones) — e.g. 好 has hǎo (good) and hào (to like). Each gets its own row with all 5 transcription systems, English meanings, and classifiers. Linked to headwords via `headword_id`.

### Full-text search (FTS5)

Regular SQL only supports exact matches (`WHERE col = 'aunt'`) or slow full-table scans (`WHERE col LIKE '%aunt%'`). [FTS5](https://www.sqlite.org/fts5.html) is SQLite's full-text search engine — it builds a specialized index for fast, accurate text search.

Three FTS5 virtual tables are needed because each searches a different kind of text with a different strategy. FTS5 only allows one tokenizer per table, so they can't be combined.

**`gloss_fts`** — English meaning search, `unicode61` tokenizer (word-boundary aware)

Searching `MATCH 'aunt'` correctly matches "maternal **aunt**" but not "r**aunt**ed". This powers `hsk_search_meaning`. The source column is `gloss_en` on `forms` — all meanings joined into a single flat string (`"maternal aunt | step-mother | childcare worker"`). FTS5 needs a single text column, not a JSON array, so `gloss_en` exists alongside `meanings_json` which holds the structured data for responses.

**`pinyin_fts`** — pinyin search, `trigram` tokenizer (substring matching)

Trigram indexes every 3-character window, so `MATCH 'nihao'` matches both `"nihao"` and `"nihaoma"`. The source column is `pinyin_concat` — pinyin with tones stripped and spaces removed (e.g. `"ayi"` not `"ā yí"`). This way searching `"ayi"` matches regardless of whether the user types spaces or tones. Note: trigram requires queries of 3+ characters — shorter queries (like `"yi"`) fall back to an indexed `WHERE pinyin_plain = ?` query in the application layer.

**`hanzi_fts`** — character search, `trigram` tokenizer

Same approach as pinyin. The source column is `hanzi_concat` — simplified and traditional concatenated with a space (e.g. `"阿姨 阿姨"`). One search matches both scripts.

### Why concat columns exist

The `forms` table has several columns that look redundant but serve different roles:

| Column          | Example                 | Purpose                                                |
| --------------- | ----------------------- | ------------------------------------------------------ |
| `pinyin`        | `ā yí`                  | Display — returned in responses                        |
| `pinyin_plain`  | `a yi`                  | Indexed exact match — for short pinyin queries         |
| `pinyin_concat` | `ayi`                   | FTS trigram source — space-free for substring search   |
| `meanings_json` | `["maternal aunt",...]` | Display — structured array for responses               |
| `gloss_en`      | `maternal aunt \| ...`  | FTS unicode61 source — flat text for word search       |
| `hanzi_concat`  | `阿姨 阿姨`             | FTS trigram source — simplified + traditional together |

FTS tables store their own copy of the indexed text alongside the search index. The actual structured data (meanings array, full pinyin, etc.) stays in `forms`; FTS queries JOIN back via `rowid`.

## Tech stack

| Component  | Technology                                                                                                                            |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime    | [Cloudflare Workers](https://workers.cloudflare.com)                                                                                  |
| Database   | [Cloudflare D1](https://developers.cloudflare.com/d1/) (SQLite at the edge)                                                           |
| Protocol   | [MCP](https://modelcontextprotocol.io) revision 2026-07-28 via stateless Streamable HTTP; clients on the 2025 revisions are served too |
| MCP SDK    | [@modelcontextprotocol/server](https://www.npmjs.com/package/@modelcontextprotocol/server) + [agents](https://www.npmjs.com/package/agents) |
| Chat view  | [MCP Apps](https://www.npmjs.com/package/@modelcontextprotocol/ext-apps) + [Hanzi Writer](https://hanziwriter.org), built into one HTML file with [Vite](https://vite.dev) |
| Language   | TypeScript                                                                                                                            |
| Validation | [Zod](https://zod.dev)                                                                                                                |
| Testing    | [Vitest](https://vitest.dev) (unit + integration against a real SQLite copy of the database)                                          |
| Linting    | [Biome](https://biomejs.dev)                                                                                                          |
| CI         | GitHub Actions (typecheck, tests with coverage thresholds, dataset check on PRs)                                                      |
| Deploy     | Cloudflare Git integration (auto-deploy on push)                                                                                      |

## Development

```bash
# Install dependencies
pnpm install

# Start local dev server
pnpm dev

# Work on the stroke-order view in a browser, with live reload
pnpm dev:view

# Build the view and copy the stroke data (pnpm dev and pnpm run deploy do this themselves)
pnpm build

# Seed local D1 database
pnpm build-seed
pnpm exec wrangler d1 execute DB --local --file=database/schema.sql
pnpm exec wrangler d1 execute DB --local --file=database/seed.sql

# Run all tests
pnpm test

# Run one tier, or all tests with a coverage report (fails below the thresholds)
pnpm test:unit
pnpm test:integration
pnpm test:coverage

# Type check
pnpm typecheck

# Lint
pnpm lint
```

### Project structure

```
src/
  index.ts              # Request router (healthz, well-known, MCP); static files never reach it
  mcp.ts                # HTTP handler for /mcp
  server.ts             # MCP server setup + tool/resource/prompt registration + server instructions
  types.ts              # Env interface (D1, rate limit, secrets)
  serverInfo.ts         # Server name, version, endpoint path and MCP revision
  datasetInfo.ts        # Dataset size quoted to clients, checked by verify-dataset
  annotations.ts        # Tool annotation constants (readOnlyHint, etc.)
  cursor.ts             # HMAC-signed pagination cursors
  db.ts                 # Typed D1 query helpers
  shape.ts              # DB row -> clean response shaping
  response.ts           # MCP response formatting helpers
  pinyin.ts             # Plain pinyin and the search key, shared by the seed script and the tools
  strokeOrderContract.ts # What the tool, the view and the stroke-data script agree on
  pos.ts                # POS tag code-to-label mapping
  middleware/
    cors.ts             # CORS headers
    errorWrap.ts        # Last-resort handler: unexpected error -> JSON-RPC -32603
    rateLimit.ts        # Per-IP rate limiting (30/min via Workers Rate Limiting binding)
  tools/                # 13 tool handlers (one file each)
    shared/             # Used by several tools: context, pagination, input schemas, result builders
  resources/            # MCP resources (meta, level lists, the stroke-order view)
view/                   # Browser code, built into dist/view/ (see "The stroke-order view")
  strokes/              # The view hsk_how_to_write opens in the chat
  preview/              # A stand-in chat host for working on the view locally
  vite.config.ts        # Build and preview settings
  thirdPartyNotices.ts  # Build step: writes the bundled libraries' licence notices into the view
public/                 # Static files the Worker serves as they are
  _headers              # Their response headers (CORS and caching for the stroke data)
  stroke-data/          # One JSON file per character; generated, not in git
database/
  schema.sql            # D1 DDL (tables, indexes, FTS5)
scripts/
  build-seed.ts         # complete.json -> database/seed.sql
  build-stroke-data.ts  # hanzi-writer-data package -> public/stroke-data/
  verify-dataset.ts     # Dataset invariant checks
  lib/dataset.ts        # Shared by the dataset scripts: dataset loading, form keys, dataset checks
  lib/seed.ts           # Turns the dataset into INSERT statements and the seed file text
  lib/strokeData.ts     # Chooses, names and copies the stroke-data files
test/
  unit/                 # Pure logic: no database, no network
  integration/          # Queries, resources and all 13 tools through a real MCP client
  helpers/              # D1 stand-in over node:sqlite, MCP test client, fixtures
  setup/                # Builds the test database and the view once per run
```

### Tests

Unit tests cover pure functions, including the parts of the view that need no browser. Integration tests build a temporary SQLite database from `database/schema.sql` and `complete.json` (the same code path as `pnpm build-seed`), then call the real server through an in-memory MCP client. `test/integration/http.test.ts` goes one layer further out and sends HTTP requests through the whole Worker, as a client on the 2025 revisions, a client on 2026-07-28 and a browser would. Nothing needs Wrangler or a network.

To record a bug before fixing it, write the test for the correct behaviour and mark it `it.fails`: it passes while the bug exists and reports "expected to fail" once it is fixed.

### The stroke-order view

`hsk_how_to_write` opens a small web page inside the chat. Its source is `view/strokes/`. `pnpm build:view` turns it into one self-contained HTML file, `dist/view/strokes/index.html`, which the Worker bundles and serves as a resource. You rarely run that command yourself: `pnpm dev`, `pnpm run deploy` and the test commands build the view first.

To work on the view, run `pnpm dev:view`. It opens a preview page that plays the part of the chat host: type some characters, switch between light and dark, pass a sample set of host colours, and see your edits as you save.

```
view/strokes/
  index.html            # The page: markup only
  styles/tokens.css     # Every colour, size, radius and timing. Change the look here
  styles/layout.css     # How the parts are arranged
  config.ts             # Behaviour: speeds, delays, hint threshold
  strings.ts            # Every piece of text shown
  icons.ts              # The small pictures on the buttons
  main.ts               # Start-up: connects the parts below
  host.ts               # The only file that talks to the chat host (MCP Apps)
  strokeData.ts         # The only file that knows where stroke data comes from
  stage.ts              # The only file that uses Hanzi Writer
  sequence.ts           # Which character is current
  modes/                # One file per mode: watch.ts, practice.ts
  progressStrip.ts      # The row of small characters
  scrollFade.ts         # Marks the edges of that row that hide more characters
  feedback.ts           # The line of text under the drawing
```

| To change                                    | Edit                                                                                 |
| -------------------------------------------- | ------------------------------------------------------------------------------------ |
| Colours, sizes, roundness, the green and red | `styles/tokens.css`                                                                  |
| A button's icon, or a new icon               | `icons.ts`, and the button's `icon` where it is created in `modes/`                  |
| Speed, delays, hints                         | `config.ts`                                                                          |
| Wording                                      | `strings.ts`                                                                         |
| Add a mode                                   | Create `modes/<name>.ts` and add it to the list in `modes/index.ts`                  |
| What the tool sends to the view              | `src/strokeOrderContract.ts`, used by both the tool and the view                     |
| When the assistant calls the tool            | `DESCRIPTION` in `src/tools/strokeOrder.ts`, and the routing line in `src/server.ts` |
| Where stroke data is served                  | `STROKE_DATA_PATH` in the contract file, and the rule in `public/_headers`           |
| The stroke data itself                       | Upgrade `hanzi-writer-data` (see "Stroke data" below)                                |

Things to know:

- **The tool is `hsk_how_to_write`; the code calls its view "stroke order".** The tool is named for what learners ask. Its files (`strokeOrder.ts`, `strokeOrderContract.ts`, `view/strokes/`) are named for what the view shows.
- **Colours follow the host.** A host may pass its theme as CSS variables. Each token in `tokens.css` uses the host's value when there is one and its own otherwise, and the soft fills of buttons and tabs are mixed from those, so they suit any palette. The view's own colours are plain neutrals, tied to no host. The preview's "Host colours" switch shows the view with a sample palette.
- **Buttons look light but stay finger-sized.** Controls are 44px tall, and a tab can be pressed over the full height of its tray. Keep that when restyling: practice mode is used on phones.
- **Hosts cache the view.** ChatGPT keeps a view for up to an hour under its address. If you change the view in a way an old copy could not cope with, such as a new field in the contract or a new place to load stroke data from, raise the version in `STROKE_ORDER_VIEW_URI` (`src/resources/strokeOrderView.ts`).
- **The view may reach one site: this server.** The resource allows only the server's own address in its content security policy. An outside address must be added there, or the host blocks it.
- **The view carries its libraries' licence notices.** The build puts Hanzi Writer, the MCP Apps SDK and the packages they use inside the view's one file. `view/thirdPartyNotices.ts` lists what was really included and writes each package's licence text into the page as an HTML comment, so nothing needs updating by hand when a dependency changes.
- **Stroke data keeps its licence too.** The data comes from [Make Me a Hanzi](https://github.com/skishore/makemeahanzi) and is under the Arphic Public License. The files are served unchanged, with the licence text next to them at `/stroke-data/ARPHICPL.TXT`.
- **The first deploy uploads about 9,600 files.** Later deploys send only files that changed. The free Workers plan allows 20,000 static files.
- **Hanzi Writer's own download address is unused.** The library carries a default address on jsDelivr in its code, so the word appears in the built view. The view always supplies the data itself, and the content security policy would block the request anyway.

### Stroke data

The strokes the view draws are not part of the view. The view downloads them, one small JSON file per character, from the server it came from.

How it is organised:

- **One source.** The data is the [hanzi-writer-data](https://github.com/chanind/hanzi-writer-data) npm package, pinned to an exact version in `package.json`. Nothing is copied into git.
- **One script.** `pnpm build:stroke-data` (`scripts/build-stroke-data.ts`) copies the package's character files into `public/stroke-data/`, which is git-ignored. `pnpm dev` and `pnpm run deploy` run it through `pnpm build`. A second run copies nothing.
- **One naming rule.** A file is named by its character's code point in hexadecimal, so 你 is `4f60.json`. The rule is `strokeDataPath` in `src/strokeOrderContract.ts`, used by both the script and the view, so the two cannot disagree.

How it reaches the view:

1. Wrangler uploads `public/` as static assets. Cloudflare serves them without running the Worker, so they cost no Worker requests and are not rate limited.
2. `public/_headers` lets other sites read the files, because the view runs inside the chat host's page, and lets browsers keep a file for a week.
3. When the server sends the view, it adds a meta tag with its own address and allows that address in the view's content security policy. The view reads the tag to know where to download from.

A character the data set does not have is a 404, which the view reports as "no stroke data".

To get a newer version of the data:

```bash
pnpm add -D -E hanzi-writer-data@<new version>
git push           # deploys run from git; by hand it is `pnpm run deploy`
```

The build sees that the version changed and replaces the whole folder. To check which version a server is serving, open `/stroke-data/source.json`:

```bash
curl https://hsk-mcp.linsnotes.com/stroke-data/source.json
# {"package":"hanzi-writer-data","version":"2.0.1","characters":9574}
```

After an upgrade, a browser that already has a character may show the old strokes for up to a week. If a new release lays out its files differently (today: one `<character>.json` per character in the package root), adjust `charactersIn` in `scripts/lib/strokeData.ts`.

### The MCP Registry listing

`server.json` is this server's entry in the [MCP Registry](https://registry.modelcontextprotocol.io), the public list that MCP catalogues read. It holds the listing's name, title, description, version and the address of the MCP endpoint. Nothing in the server reads it; only the `mcp-publisher` tool does.

To publish or update the listing:

```bash
brew install mcp-publisher
mcp-publisher validate       # checks server.json
mcp-publisher login github   # proves you own the io.github.<username> part of the name
mcp-publisher publish
```

Things to know:

- **The name is permanent.** A different name creates a second entry; an old entry can be marked deleted but not removed.
- **A published version cannot be edited.** To change the description or the address, raise `version` in `package.json` and `server.json` together and publish again. `test/unit/serverJson.test.ts` fails if the two versions, the repository or the endpoint address disagree.
- **The registry is in preview**, and its documentation warns that entries may be reset.

### Upgrading the MCP packages

`agents` works with one exact version of `@modelcontextprotocol/server` and `@modelcontextprotocol/client`, so the three are pinned and must be upgraded together: check the peer dependencies of the new `agents` release and install the versions it names. `@modelcontextprotocol/ext-apps` (the stroke-order view) is pinned too; when upgrading, check that its peer dependencies accept those versions.

When an upgrade adds a newer MCP revision, update `MCP_PROTOCOL_VERSION` in `src/serverInfo.ts`. `test/integration/http.test.ts` fails if that constant is not a revision the server really offers.

### Dataset integrity

`scripts/lib/dataset.ts` contains a hardcoded SHA-256 hash of `complete.json`. When `pnpm verify-dataset` runs, it hashes the file again and compares — if someone accidentally modifies or replaces the file, the check fails. You can verify the hash yourself:

```bash
shasum -a 256 complete.json
```

When you change `complete.json` on purpose, update what describes it, then reload the production database (next section):

- the hash and the other expected values in `scripts/lib/dataset.ts`
- `HEADWORD_COUNT` and `FORM_COUNT` in `src/datasetInfo.ts`, and the same counts in this README and in the header of `database/schema.sql`
- `DATASET_VERSION` in `wrangler.toml`, in both places

### Updating the production database

Pushing to GitHub deploys the code only. The words live in the D1 database, and that changes only when you load it yourself. So after any change to `complete.json` or `database/schema.sql`, production keeps serving the old data until you reload it. If the schema changed (a table or a column), tools fail with database errors until then.

To reload it:

```bash
pnpm build-seed      # complete.json -> database/seed.sql; stops if the dataset checks fail
pnpm exec wrangler d1 execute hsk_db --remote --file=database/schema.sql
pnpm exec wrangler d1 execute hsk_db --remote --file=database/seed.sql
```

Things to know:

- **`--remote` is what reaches production.** Without it, the commands change only the local development copy.
- **Run the two `execute` commands back to back.** `schema.sql` drops every table, so the database is empty until `seed.sql` has loaded. If a command fails, D1 puts the database back as it was and the command can be run again.
- **When the schema changed, reload right after the deploy.** The deployed code and the database must agree on tables and columns, so one of them is briefly ahead of the other whichever goes first. When only the data changed, the order does not matter.

To check the result, read `hsk://meta`. Its counts come from the database, and they should equal the numbers at the top of this README:

```bash
curl -s https://hsk-mcp.linsnotes.com/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "MCP-Protocol-Version: 2025-06-18" \
  -d '{"jsonrpc":"2.0","id":1,"method":"resources/read","params":{"uri":"hsk://meta"}}'
# ... "headword_count": 10896, "form_count": 11978 ...
```

## License

MIT

## Attribution

Dataset: `complete.json` is maintained in this repository. Its file format is based on that of [drkameleon/complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary) by drkameleon (MIT), and it started as a copy of that file. What changed since:

- **Word list and levels:** they follow the 2025 HSK 3.0 syllabus only. The HSK 2.0 levels were removed, 839 words were added and 1,413 were removed.
- **Level field:** `level` holds plain numbers, such as `[1, 5]`, where upstream writes `["new-1", "new-5"]`. 7 stands for the 7-9 band.
- **Readings:** corrected where the upstream reading was not the one the syllabus teaches, and each added word's romanisations were generated from its pinyin.
- **Parts of speech:** 71 words that had none take theirs from the HSK 3.0 standard, as transcribed in [ivankra/hsk30](https://github.com/ivankra/hsk30).
- **Unchanged from upstream:** the meanings, romanisations, frequencies and radicals of the words that were kept.

Traditional forms and pinyin for the added words come from [CC-CEDICT](https://cc-cedict.org/wiki/) (CC BY-SA 4.0), and their radicals from [Make Me a Hanzi](https://github.com/skishore/makemeahanzi).

Stroke-order view: drawn with [Hanzi Writer](https://github.com/chanind/hanzi-writer) by David Chanin (MIT). The view's file includes the licence notices of every library built into it.

Stroke data: [hanzi-writer-data](https://github.com/chanind/hanzi-writer-data) by David Chanin, derived from [Make Me a Hanzi](https://github.com/skishore/makemeahanzi) (copyright 1999 Arphic Technology Co., Ltd., copyright 2016 Shaunak Kishore) and the Arphic PL KaitiM GB and UKai fonts (copyright 1999 Arphic Technology Co., Ltd.). It is licensed under the [Arphic Public License](https://github.com/chanind/hanzi-writer-data/blob/master/ARPHICPL.TXT), and this server serves an unchanged copy of the package's character files together with that licence.
