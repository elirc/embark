# Case study: a video streaming service

> **Reading time:** 26 minutes
> **Prerequisites:** [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md), [Asynchronous work: queues, workers and the outbox](../08-system-design/05-asynchronous-work.md), [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md), [Networking for application engineers](../01-foundations/07-networking-for-application-engineers.md), [Case study: a file sync service](10-file-sync-service.md)
> **Summary:** On-demand video from upload to playback: a transcoding pipeline, adaptive bitrate streaming, CDN egress as the dominant cost, view counts and resume points, and live streaming as the next step.

A **video streaming service** lets people upload videos and lets others watch them on a browser, phone or television, starting within a second or two without stopping to load. **On-demand** video is recorded before anyone watches it. **Live** video is watched while it is being recorded.

This case argues one idea. Almost all of a video service's cost and difficulty is in moving bytes. You pay for compute once, when a video is uploaded and converted. You pay for **egress**, the traffic leaving your network towards viewers, every time anyone presses play, for as long as the video exists. So two numbers drive the design: the **cache hit rate** at the edge of the network, which decides how many bytes your own servers send, and the **bitrate ladder**, which decides how many bytes each viewer receives.

The [file sync case](10-file-sync-service.md) is the closest relative: both accept large files in resumable parts. But a synced file goes to a handful of the owner's devices, and a video goes to millions of viewers, at several quality levels, from servers near each of them.

Try the design yourself for 20 minutes before reading on, then compare ([How to use this material](../00-how-to-use-this.md) explains why).

## Requirements and non-goals

A few terms first. **Bitrate** is how many bits one second of video takes, in megabits per second (Mbit/s). **Transcoding** is converting an uploaded video into other sizes and bitrates. A **rung** is one of those versions, such as 720p at 3 Mbit/s, and the **bitrate ladder** is the full set of rungs for a video. A **segment** is a few seconds of one rung, stored as its own small file. A **manifest** is a small text file that lists the rungs and the segments of each, so a player knows what to fetch.

Functional requirements:

- A creator uploads a video file of up to 4 hours from a browser or a phone. A dropped connection resumes from where it stopped instead of starting again.
- The service transcodes the upload into a five-rung ladder and tells the creator when it is ready to watch.
- A viewer presses play and watches. The quality goes up and down with their network instead of stopping.
- A signed-in viewer who stops halfway resumes at the same point on any device.
- Each video shows a view count.
- A creator can delete a video, and it stops playing everywhere.

Non-functional requirements, written as numbers:

- Playback starts within 2 seconds at the 95th percentile on a typical home or mobile connection.
- The **rebuffer ratio**, the share of watching time spent stalled waiting for data, stays under 0.5%.
- A typical 8-minute upload is ready to watch within 10 minutes of the upload finishing.
- No uploaded video is ever lost once the service has said "upload complete".
- A deleted video stops starting new playbacks within 1 minute.
- View counts may lag by a minute and may be approximate. Resume points may be up to 10 seconds behind.

Non-goals for the first version:

- Live streaming. It is the last stage of the [evolution](#evolution-over-time), because it changes the latency budget in ways that would distort everything else.
- Codec and compression internals. This chapter treats the encoder as a black box that turns one input into one rung.
- Recommendations and search. Those read separate indexes; see [Case study: a recommendation system](20-recommendation-system.md) and [Search systems](../08-system-design/18-search-systems.md).
- Paid content protection, comments and monetisation.

## Estimates

| Input | Value | Source |
|---|---|---|
| Daily viewers | 20 million | Assumption |
| Watching time per viewer per day | 30 minutes | Assumption |
| Uploads a day | 200,000 | Assumption |
| Average upload length | 8 minutes | Assumption |
| Average bitrate actually delivered | 3 Mbit/s | Assumption: a mix of phones on middle rungs and televisions on the top rung |
| Peak to average ratio for watching | 3 to 1 | Assumption: evenings |
| Segment length | 4 seconds | Assumption; the [second deep dive](#deep-dive-adaptive-bitrate-streaming) explains the choice |
| Compute price | $0.04 per vCPU-hour | Assumption, the same as [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md) |
| Egress price at this volume | $0.005 per GB | Assumption chosen for the arithmetic, not a quote. Large contracts are priced per deal, and small accounts pay many times more; chapter 10 assumed $0.08 for Hoist |
| Storage price | $0.01 per GB-month | Assumption |

The ladder, with the transcoding cost of each rung. A **CPU-minute** is one processor core busy for one minute.

| Rung | Bitrate | Storage per minute of video | CPU-minutes per minute of video |
|---|---|---|---|
| 240p | 0.4 Mbit/s | 3 MB | 0.25 |
| 360p | 0.8 Mbit/s | 6 MB | 0.5 |
| 480p | 1.4 Mbit/s | 10.5 MB | 1 |
| 720p | 3.0 Mbit/s | 22.5 MB | 2 |
| 1080p | 5.0 Mbit/s | 37.5 MB | 4 |
| All five | 10.6 Mbit/s | 79.5 MB | 7.75 |

Every row of the table is an assumption. Storage per minute is the bitrate times 60 seconds, divided by 8 bits per byte: for 720p, 3.0 × 60 ÷ 8 = 22.5 MB. Measure the CPU column on your own encoder settings; it can move by a factor of several.

```text
Uploaded video a day:   200,000 × 8 min                       = 1.6 million minutes
Transcoding a day:      1.6 million × 7.75 CPU-minutes        = 12.4 million CPU-minutes
                                                              ≈ 206,667 CPU-hours
Cores busy on average:  206,667 ÷ 24                          ≈ 8,600
Transcoding cost:       206,667 × $0.04                       ≈ $8,270 a day ≈ $248,000 a month

Storage growth a day, by rung:
  240p  1.6 million × 3 MB     =   4.8 TB
  360p  1.6 million × 6 MB     =   9.6 TB
  480p  1.6 million × 10.5 MB  =  16.8 TB
  720p  1.6 million × 22.5 MB  =  36.0 TB
  1080p 1.6 million × 37.5 MB  =  60.0 TB
  Total                        = 127.2 TB a day ≈ 46 PB a year (originals not included)
Storage cost:           each day adds 127,200 GB × $0.01      ≈ $1,270 a month, for ever
                        after one year: 46 million GB × $0.01  ≈ $464,000 a month

Watching a day:         20 million × 30 min                   = 600 million minutes
                                                              = 3.6 × 10^10 viewer-seconds
Concurrent viewers:     3.6 × 10^10 ÷ 86,400                  ≈ 417,000 average
                        × 3 at peak                           ≈ 1.25 million
Egress at peak:         1.25 million × 3 Mbit/s               ≈ 3,750 Gbit/s (3.75 Tbit/s)
Egress a day:           3.6 × 10^10 s × 3 Mbit/s ÷ 8          = 1.35 × 10^10 MB = 13.5 PB
Egress cost:            13.5 million GB × $0.005              ≈ $67,500 a day ≈ $2.0 million a month

Segment requests:       1.25 million viewers ÷ 4 s            ≈ 312,000 a second at peak
```

Three results stand out.

First, egress is about eight times the transcoding bill ($2.0 million against $248,000 a month), even at a price per GB that is low on purpose. The ratio of watching to uploading explains it: 600 million minutes watched against 1.6 million uploaded is 375 minutes delivered for every minute converted, every day. You convert once. You deliver for as long as people keep watching.

Second, storage is small per day but grows without stopping, so by the end of year one it is the second-largest line. The top rung alone is 47% of it (60 of 127.2 TB).

Third, the cache hit rate decides how much of that 3.75 Tbit/s your own **origin** has to send. The origin is the storage and servers that hold the master copy of every segment. A **CDN** (content delivery network) is a fleet of **edge** servers near viewers that each keep copies ([Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md) introduces both). The **hit rate** is the share of requests an edge answers from its own copy.

```text
                     Origin bandwidth at peak        Origin requests at peak
90% hit rate:        3,750 × 0.10 = 375 Gbit/s       312,000 × 0.10 ≈ 31,000 a second
95% hit rate:        3,750 × 0.05 = 188 Gbit/s       312,000 × 0.05 ≈ 15,600 a second
99% hit rate:        3,750 × 0.01 =  38 Gbit/s       312,000 × 0.01 ≈  3,100 a second
```

Moving from 90% to 95% halves the origin, because the origin's load follows the miss rate (10% to 5%), not the hit rate. Each point of hit rate saves about 37 Gbit/s of origin capacity.

## API

*Illustrative sketch of the API.* Paths and field names are invented for this case.

```text
Upload (creator)
POST /v1/uploads                       { title, sizeBytes, contentType }
                                       → 201 { uploadId, videoId, partSize: 8388608, expiresAt }
PUT  /v1/uploads/<uploadId>/parts/<n>  body: the bytes of part n, header Content-SHA256
                                       → 200 { n, etag }           a repeated part is harmless
GET  /v1/uploads/<uploadId>            → 200 { partsReceived: [1, 2, 3, 5, …] }   for resuming
POST /v1/uploads/<uploadId>/complete   { parts: [{ n, etag }, …] }
                                       → 202 { videoId, status: "processing" }

Playback (viewer)
GET  /v1/videos/<videoId>/playback     → 200 { manifestUrl, expiresAt, resumeAtSeconds }
                                       → 409 { status: "processing" } | 404 | 410 (deleted)
GET  <manifestUrl>                     served by the CDN; lists rungs, then segments per rung
GET  <segment URLs from the manifest>  served by the CDN; immutable

Viewing data (viewer)
POST /v1/videos/<videoId>/progress     { playbackSessionId, positionSeconds, seq }  → 204
POST /v1/videos/<videoId>/views        { playbackSessionId }                         → 204
```

The upload follows the same pattern as [the file sync case](10-file-sync-service.md): the client splits the file into parts, sends each part on its own, and can ask which parts arrived. Each part is **idempotent**, meaning that sending it twice has the same effect as sending it once, so a client that is unsure whether a part landed simply sends it again.

The playback call does not return video. It returns a short-lived signed URL for the manifest, and from then on the player talks only to the CDN. The application servers handle one request per playback; the CDN handles one per segment, about 450 for a 30-minute session.

## High-level design

```text
 creator                                                                          viewer
 ┌──────────┐  parts   ┌─────────────┐ "complete"  ┌────────────────────────┐
 │ uploader │ ───────> │ upload API  │ ──────────> │ job queue + scheduler  │
 └──────────┘          │ (resumable) │  (outbox)   │ (transcoding job graph)│
                       └──────┬──────┘             └───────────┬────────────┘
                              │ parts                          │ tasks
                              v                                v
                       ┌─────────────┐  read source  ┌──────────────────┐
                       │ object store│ <──────────── │ transcode workers│
                       │ (originals) │               │ (one chunk, one  │
                       └─────────────┘               │  rung per task)  │
                                                     └────────┬─────────┘
                                                              │ segments + manifests
                                                              v
 ┌────────┐ segments  ┌──────────┐ miss ┌──────────────┐ miss ┌──────────────┐
 │ player │ <──────── │ CDN edge │ ───> │ CDN regional │ ───> │ segment store│
 └───┬────┘           └──────────┘      │ tier (shield)│      │ (origin)     │
     │                                  └──────────────┘      └──────────────┘
     │ playback, progress, views
     v
 ┌──────────────┐   ┌──────────────────┐   ┌─────────────────────────┐
 │ playback API │   │ progress store   │   │ view events → counters  │
 │ (metadata DB)│   │ (key-value)      │   │ (batched, approximate)  │
 └──────────────┘   └──────────────────┘   └─────────────────────────┘
```

1. The uploader sends parts to the upload API, which writes them to an object store. An **object store** is a storage service that keeps whole files under keys, very durably, and is cheap per byte.
2. On "complete", the upload API marks the video as processing and, in the same transaction, writes a job to an **outbox**: a table of messages to publish, written together with the business change so that neither can happen without the other ([Asynchronous work](../08-system-design/05-asynchronous-work.md)).
3. The scheduler expands the job into a graph of small tasks. Workers transcode chunks of the source into each rung and write segments to the segment store.
4. When every rung of every chunk exists, the scheduler writes the manifests and marks the video ready.
5. A player asks the playback API for a manifest URL, then fetches segments from the nearest CDN edge. A miss goes to a regional tier, and only a miss there reaches the origin. Position and view reports go to separate stores, off the playback path.

## Data model

| Store | Key | Columns or contents | Why this store |
|---|---|---|---|
| `videos` (relational) | video_id | owner_id, title, status (`uploading`, `processing`, `ready`, `failed`, `deleted`), duration_s, encode_version, created_at | Small rows, transactional status changes |
| `uploads` (relational) | upload_id | video_id, size_bytes, part_size, parts_received (bitmap), expires_at | Resumes need to know which parts arrived |
| `transcode_tasks` (relational or queue) | (video_id, chunk, rung) | status, attempts, lease_until, worker_id, output_checksum | One row per unit of work, so each retries alone |
| Object store, originals | `orig/<videoId>` | The uploaded file | Kept so a better encoder can redo the ladder later |
| Segment store | `v/<videoId>/<encodeVersion>/<rung>/seg-<index>` | Segment bytes | Immutable keys, so they can be cached indefinitely |
| Segment store | `v/<videoId>/<encodeVersion>/master` and `…/<rung>/index` | Manifests | Written last |
| `watch_progress` (key-value) | (user_id, video_id) | position_s, seq, updated_at | High write rate, last write wins |
| `view_counts` (key-value) | video_id | approximate count, updated_at | Read on every page, written in batches |

The segment key carries `encodeVersion`, so a re-encode writes new keys and a new manifest. Nothing at a CDN is ever overwritten, so nothing needs a purge. This is the same idea as the content-hashed file names under `/_next/static/` that [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md) describes: a URL that can never point at different bytes can be cached indefinitely.

## Deep dive: the transcoding pipeline

### Getting the bytes in

An 8-minute phone video at an assumed 10 Mbit/s is 600 MB. Uploaded at 5 Mbit/s, that takes 16 minutes. A drop at minute 14 that forces a restart loses 14 minutes. So uploads are **resumable**: the file is sent in parts of, say, 8 MB (75 parts for 600 MB), each part is acknowledged on its own, and after a drop the client calls `GET /v1/uploads/<uploadId>` to learn which parts arrived and sends only the rest. A checksum on each part rejects damaged parts. Unlike in the [file sync case](10-file-sync-service.md), parts are not content-addressed: two creators rarely upload identical bytes, so deduplication would save little.

Abandoned uploads expire. A job deletes parts whose `expires_at` has passed, so storage does not fill with half-finished files.

### Splitting the work into a graph

Transcoding the 8-minute video into all five rungs on one core takes 8 × 7.75 = 62 CPU-minutes. That breaks the 10-minute requirement. The fix is to split the source into **chunks**, short pieces that can be transcoded independently, and to run every chunk and rung as its own task.

```text
                         ┌──> chunk 1  × 240p  ──┐
 source ──> probe ──> split ──> …                 ├──> package 240p  ──┐
 (8 min)   (length,      │   16 chunks × 5 rungs  ├──> …               ├──> write manifests ──> "ready"
           format)       │   = 80 tasks           ├──> package 1080p ──┘
                         └──> chunk 16 × 1080p ──┘
                         also: audio, thumbnails, captions (if supplied)
```

With 30-second chunks, the 8-minute video becomes 16 chunks and 80 tasks. The slowest task is one chunk of the top rung: 0.5 minutes × 4 CPU-minutes = 2 CPU-minutes. With enough idle workers, the video is ready in a few minutes whatever its length; a 4-hour upload is 2,400 tasks but takes about the same wall-clock time if the cluster has room.

That is a **job graph**: a set of tasks with dependencies between them, each run as soon as its inputs exist. [Workflow and job orchestration](../08-system-design/19-workflow-and-job-orchestration.md) covers the engines that run such graphs. You do not need one on day one; a `transcode_tasks` table and a scheduler that asks "are all of this video's tasks done?" is enough to start.

### Retries per task

Each task is claimed with a **lease**: a worker marks the row with its id and a `lease_until` time, renews the lease while it works, and loses the row if it stops renewing. A worker that crashes leaves an expired lease, and another worker takes the task. Because the output key is fixed by (video, encode version, rung, chunk), a retried task writes the same key again, so a duplicate run does no harm. The task is idempotent by construction.

Retries are per task, not per video. One failed chunk out of 80 reruns one 2-minute task, not 62 CPU-minutes. Cap attempts at, say, three. A chunk that fails every time is usually a damaged or unusual source, a **poison** input. Mark the video `failed` with a reason the creator can read, and keep the original so it can be retried after a fix.

### "Ready" means every rung exists

The video is announced only when every task has succeeded and the manifests have been written. The manifests are written last, after the segments they list. A player that reads a manifest can therefore always fetch every segment in it.

Publishing as soon as the 480p rung is done is a valid later feature, but it needs a manifest that lists only finished rungs and a second manifest under a new URL later, so no edge caches a manifest that promises a missing rung. A missing segment is a stall, which the rebuffer requirement forbids. The safe default is one event, `video.ready`, published through the outbox when the last task finishes.

## Deep dive: adaptive bitrate streaming

**Adaptive bitrate streaming** (ABR) means the player picks a rung for each segment based on how its network is doing right now, and can switch rung at any segment boundary. Two widely used formats work this way, HLS (HTTP Live Streaming) and DASH (Dynamic Adaptive Streaming over HTTP). Both use the same parts: segments of a few seconds and manifests that list them.

### How the player chooses

The player keeps a **buffer**: the segments it has downloaded but not yet shown, measured in seconds of video. Before each request it does two things.

1. It measures throughput from the last few downloads. A 4-second segment at 3 Mbit/s is 12 Mbit, or 1.5 MB. If that took 1.2 seconds, the network delivered 10 Mbit/s.
2. It picks the highest rung that fits under the measured throughput with a safety margin, and it also looks at the buffer. With 20 seconds buffered, it can try a higher rung. With 4 seconds buffered, it drops a rung at once, because a stall is worse than a blurry picture.

A worked example. A viewer on a train has a measured 4 Mbit/s and a 30-second buffer, playing 720p at 3 Mbit/s. The train enters a tunnel and throughput falls to 1 Mbit/s. The next 720p segment would take 12 ÷ 1 = 12 seconds to download, while only 4 seconds of video play from it, so the buffer drains by 8 seconds per segment. The player sees the falling buffer and switches to 480p, then to 360p at 0.8 Mbit/s, which downloads faster than it plays and lets the buffer refill. The viewer sees a softer picture, not a stall.

### Startup time against segment length

Startup is the time from pressing play to the first frame: the playback URL, two manifests and at least one segment, which usually takes the longest.

| Segment length | First segment at 240p (0.4 Mbit/s), 5 Mbit/s link | First segment at 720p (3 Mbit/s), 5 Mbit/s link | Requests per viewer-minute | Effect on the CDN |
|---|---|---|---|---|
| 2 s | 0.8 Mbit, 0.16 s | 6 Mbit, 1.2 s | 30 | Twice the requests; more overhead per byte |
| 4 s | 1.6 Mbit, 0.32 s | 12 Mbit, 2.4 s | 15 | The default in this design |
| 10 s | 4 Mbit, 0.8 s | 30 Mbit, 6 s | 6 | Fewer requests, but slow starts and slow switching |

Two choices follow. Start every playback on a low rung, so the first segment arrives in a fraction of a second, then climb. And keep segments short enough to switch quickly but long enough that request overhead stays small. Each segment must be playable on its own, so shorter segments also compress slightly worse.

The startup budget, with assumed numbers and a 50 ms round trip:

```text
Playback API call (connection already open):  1 round trip   ≈  50 ms + 30 ms server time
Master manifest from the CDN edge:            1 round trip   ≈  50 ms
Rung manifest from the CDN edge:              1 round trip   ≈  50 ms
First segment, 240p, 5 Mbit/s link:           1.6 Mbit ÷ 5   ≈ 320 ms + 50 ms
Total                                                        ≈ 550 ms, well under the 2 s target
```

A miss at both cache tiers adds a trip to the origin, perhaps 100 to 200 ms. [Networking for application engineers](../01-foundations/07-networking-for-application-engineers.md) explains why round trips, not bandwidth, decide the time for small requests.

## Deep dive: delivery and cost

### Tiered caches

A single layer of edges has a problem. Each edge sees only its own viewers, so a title watched 50 times a day worldwide may be watched less than once a day at any one edge and will be evicted before the next request. A **regional tier**, sometimes called an **origin shield**, is a second cache layer between the edges and the origin. Each edge sends its misses to one regional cache, which sees the combined demand of many edges.

```text
Edge hit rate:                         85%   (assumption)
Share of edge misses the region hits:  67%   (assumption)
Requests reaching the origin:          0.15 × (1 − 0.67) = 0.15 × 0.33 ≈ 0.05
Combined hit rate:                     ≈ 95%
```

The regional tier turned an 85% edge into a 95% system, which the estimate showed halves the origin compared with 90%. It also merges duplicate misses: when 200 edges all miss on the same new segment at the same moment, the regional tier fetches it from the origin once. That is called **request collapsing**.

### The long tail

The **long tail** is the large number of titles that are each watched rarely but together make up a real share of viewing. Assume 80% of views go to 5% of titles and the other 20% are spread across the rest of a catalog of tens of millions. The popular 5% stay cached everywhere. The tail never does: a video watched three times a week will be evicted between views at almost every edge, and often at the regional tier too.

So the tail sets the size of your origin, because most origin traffic is tail traffic. Its top rung costs storage but is rarely delivered, so it is the first thing to trim: a video with no views in a year could keep its original and three lower rungs, and regenerate the rest on request. And the tail is why raising the hit rate stops working past a point: you cannot cache everything everywhere.

### Pre-positioning

For titles you know will be popular, such as a new episode of a series with millions of followers, **pre-position** the first minutes of every rung at the regional tiers before release, so the first wave of viewers hits warm caches instead of sending millions of misses to the origin in one minute.

### Egress dominates the bill, so spend compute to save it

[Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md) introduced egress as one line on Hoist's bill. Here it is most of the bill. That changes how you think about transcoding: an extra CPU-minute spent once can be paid back by bytes saved on every view.

A worked example. Suppose a slower encoder setting, at twice the CPU, makes every rung 10% smaller at the same picture quality (an assumption).

```text
Extra compute per source minute:  7.75 CPU-minutes = 0.129 CPU-hours × $0.04   ≈ $0.0052
Saving per watched minute:        10% × 3 Mbit/s × 60 s ÷ 8 = 2.25 MB = 0.00225 GB
                                  × $0.005                                       ≈ $0.0000113
Break-even:                       $0.0052 ÷ $0.0000113                           ≈ 460 watched minutes
                                                                                    per source minute
```

So the expensive encode pays for itself after roughly 460 full views. Applied to every upload, it doubles the transcoding bill for videos that mostly never get there. Applied only to videos that cross a view threshold, it is a clear saving, with one correction: a background re-encode pays the whole slow encode again (2 × 7.75 = 15.5 CPU-minutes per source minute, not the extra 7.75), so its break-even is about 920 views. Set the threshold well above that. The design follows: encode every upload once at the standard setting, then re-encode the popular ones in the background under a new `encodeVersion`. This is [cost engineering](../08-system-design/24-cost-engineering.md) in its simplest form: put the expensive work where the multiplier is.

## Deep dive: viewing data

### View counts off the hot path

Define a view first: say, a playback that reaches 30 seconds. Assume 3 views per viewer a day.

```text
Views a day:        20 million × 3      = 60 million
Average rate:       60 million ÷ 86,400 ≈ 700 a second; ≈ 2,100 at peak
One viral video:    50,000 views a second, all on one counter (assumption)
```

The total rate is small. The problem is the hot counter: 50,000 increments a second on one row queue behind each other in almost any database. Each ingest server keeps a count per video in memory, and every 10 seconds it adds its totals to the stored counter with one increment per video. With 100 ingest servers, the viral video's 50,000 writes a second become 100 writes every 10 seconds. A crashed server loses at most 10 seconds of counts: acceptable for a displayed count, not for anything billed (see [Case study: ad click aggregation](19-ad-click-aggregation.md) for exact counting).

Deduplicate by `playbackSessionId` before counting, so a repeated report does not inflate the number. For unique viewers, use HyperLogLog: a summary of a few kilobytes that estimates how many different ids it has seen, typically to within about 1%, instead of a set of every viewer id.

### Resume position written every few seconds, not every second

```text
Concurrent viewers at peak:          1.25 million
Write every second:                  1.25 million writes a second
Write every 10 seconds:              125,000 writes a second
Every 10 s, and on pause and exit:   ≈ 125,000 a second, plus a small extra for pauses
```

Writing every second buys almost nothing: a viewer who resumes 9 seconds early barely notices. So the player writes every 10 seconds and on pause, seek and exit, to a key-value store keyed by (user, video). Each write carries a `seq` number that rises within the playback session, so an out-of-order write from a slow network does not move the position backwards. The player also keeps the position locally for the same device. This is [last-writer-wins](../08-system-design/06-consistency-and-coordination.md#last-writer-wins-and-what-it-loses) with an ordering field, which is safe here because a lost position costs only a few seconds of video.

## Failure modes

| Failure | What happens | Response |
|---|---|---|
| Upload connection drops | The creator would lose the upload | Resumable parts; the client asks which parts arrived and sends the rest |
| A transcode worker dies mid-task | One task stops | Its lease expires; another worker reruns the task to the same output key |
| A poison chunk fails every attempt | The video never becomes ready | Cap attempts at three; mark `failed` with a reason; keep the original; alert if the failure rate rises after an encoder release |
| A bad encoder release produces broken output | Many new videos play badly | Roll encoder changes out to a small share of uploads first, compare output checks, and re-encode affected videos under a new `encodeVersion` |
| Manifest published before its segments | Players stall on missing segments | Write manifests last; announce `ready` only after every task succeeds |
| A CDN region fails | Viewers there see errors or slow starts | Route to the next region by DNS or to a second CDN; players retry a failed segment once on another host |
| Caches go cold (new CDN, mass eviction) | Origin load jumps from 5% towards 100% of 3.75 Tbit/s | Move traffic over gradually, a few percent at a time, and pre-position popular titles first |
| A viral video's counter | One row takes every increment | Count in memory per server and flush every 10 seconds |
| The progress store is slow | Resume points fall behind | Writes can be dropped; the player keeps a local position and sends the latest one when the store recovers |
| A deleted video is still cached | Its segments sit at edges | Manifest TTL of 1 minute plus a check in the playback API; segments may stay cached because nothing links to them any more |

The last row shows the value of splitting the playback API from the CDN: deletion stops new playbacks without touching any edge. A legal takedown adds an explicit purge, which [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md) warns is slow and partial, so it is a backup, not the plan.

## Evolution over time

1. **One region, whole-file transcoding.** An upload API, an object store, a queue, a few workers that transcode each video in one task, and a single CDN in front of the object store. Correct, simple, and slow for long videos.
2. **The segment job graph and a full ladder.** Chunked transcoding with per-task retries, five rungs, adaptive streaming and batched view counts. This is the design above.
3. **Cost at scale.** A regional cache tier, pre-positioning, background re-encoding of popular titles, trimming the top rungs of cold titles, originals moved to a cheaper and slower storage class, and a second CDN for failover and price competition.
4. **Live streaming.** A different pipeline, described next.

### Live as the next stage

Live video cannot be transcoded after upload, because there is no "after". An **ingest** server receives the creator's stream, and encoders produce every rung in real time, segment by segment, as the video arrives. The manifest is no longer fixed: it gains a new segment every few seconds, so players must fetch it again and again, and the CDN can cache it for only about one segment length.

The new trade-off is latency against stability. **Glass-to-glass latency** is the delay from the camera lens to the viewer's screen.

```text
Encode and package one 4 s segment:      ≈ 4 s (a segment cannot be sent until it is complete)
Upload to the origin and reach the edge: ≈ 1 s
Player holds 3 segments before playing:  3 × 4 s = 12 s
Total                                    ≈ 17 s
```

Shorter segments, or sending parts of a segment as they are produced, bring this down to a few seconds. The cost is a smaller buffer and so more stalls, many more requests, and edges that must merge millions of identical requests for the newest segment. A sports broadcast may accept that risk; a lecture should keep the longer buffer. [Real-time systems](../08-system-design/17-real-time-systems.md) covers the connection side of the same tension.

## What an interviewer probes

| Probe | What a strong answer covers |
|---|---|
| "Where does the money go?" | Egress, with the arithmetic: 600 million watched minutes against 1.6 million uploaded, and egress about eight times transcoding |
| "How does the video get uploaded on a bad phone network?" | Resumable parts with checksums, asking which parts arrived, expiry of abandoned uploads |
| "An 8-minute video takes an hour to transcode. Fix it." | Split into chunks, one task per chunk and rung, per-task retries with leases, idempotent output keys |
| "When is a video ready?" | When every rung of every chunk exists; manifests written last; one ready event through an outbox |
| "How does the player cope with a tunnel?" | Throughput measurement, buffer level, dropping a rung before the buffer empties, starting low |
| "Why 4-second segments?" | Startup time and switching speed against request count and compression, with numbers |
| "What does a 95% CDN hit rate buy over 90%?" | Half the origin load, because origin load follows the miss rate |
| "What about videos nobody watches?" | The long tail, regional tiers, trimming rungs, cheaper storage for originals |
| "How do you count views on a viral video?" | In-memory aggregation per server, periodic increments, deduplication by session, approximate distinct counts |
| "Now make it live." | Real-time encoding, a growing manifest, glass-to-glass latency arithmetic, and the stall risk of a small buffer |

## How Hoist would do it

Hoist has no video; `SPEC.md` never mentions it. Yet one part of Hoist already does what this chapter recommends, with program execution in place of pictures.

### Hoist already streams data, not pixels

The step-through visualizer (SPEC 5.11) runs code once with tracing and then replays the recording. The sandbox sends the trace to the host in batches: `TRACE_BATCH_STEPS` in `lib/tracer/types.ts` is 200 steps per `trace` message. On the host, `lib/runner/host.ts` handles each `trace` message by calling `appendBatch` from `lib/tracer/recording.ts`, which adds the batch to a `TraceRecording` that starts as `emptyRecording()`. Recording stops at `MAX_TRACE_STEPS`, 2,000 steps, and the recording's `capped` flag says so. If the run ends before its last batch arrives, for example on a timeout, `complete` stays false, much as a video with a failed chunk is never marked ready.

Then `lib/tracer/replay.ts` rebuilds what the learner sees. `indexRecording` groups heap versions by object, and `heapObjectAt` finds an object's version at any step with a binary search, so the scrubber in `components/visualizer/Visualizer.tsx` can jump to step 1,500 without replaying the first 1,499. The heap is stored as versions that appear only when an object's contents change (see the comment at the top of `lib/tracer/types.ts`).

This is the lesson of segments and manifests: send the smallest representation that lets the receiver rebuild the picture, in pieces it can fetch and seek through, and render at the edge, which for Hoist is the learner's browser. A screen recording of the visualizer would be video, with a ladder and a CDN bill. The recording is data: it renders sharply at any size, costs nothing extra to deliver, and `announceStep` in `lib/tracer/replay.ts` turns each step into a sentence for screen readers, which a video cannot do.

Static files already reach learners the way segments reach viewers. [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md) describes Hoist's plan as one machine behind a CDN, and `lib/offline/caching.ts` gives the service worker a stale-while-revalidate strategy (`swr`) for the content-hashed files under `/_next/static/`, the sandbox runtime and the search index: answer at once from the device's cache, then refresh the copy in the background.

### If Hoist added lesson videos

Hoist should buy a hosted video service. Transcoding, adaptive players and video egress are not what Hoist is for, and the numbers agree. Take the 100,000 daily learners assumed in [Approaching a system design](../08-system-design/01-approaching-a-design.md), and assume 30% of them watch 5 minutes of video a day at the 480p rung:

```text
Watched a day:    100,000 × 30% × 5 min × 60 s  = 9 million viewer-seconds
Bytes a day:      9 million × 1.4 Mbit/s ÷ 8    ≈ 1.6 TB
Bytes a month:    1.6 TB × 30                   ≈ 47 TB
At chapter 10's assumed $0.08 per GB:           ≈ $3,800 a month
```

That is about ten times the $370 CDN line that chapter 10 estimates for all of Hoist's pages and assets. A hosted service bundles transcoding, the ladder, the player and delivery at a price per minute watched you can compare with that estimate. Building it would add an upload pipeline, a job graph and an on-call rotation for a feature that is not the product's core.

Two Hoist requirements would still cost real work. SPEC 5.18 requires WCAG 2.2 AA, and recorded video with speech needs captions to meet it, so every lesson video needs a caption file and, ideally, a transcript. And SPEC 5.18 promises that lessons in progress keep working offline. The current service worker would not cache video at all, for three reasons visible in `lib/offline/caching.ts`. `strategyFor` returns `bypass` for any request to another origin, and a hosted service serves video from its own. Segment file types are not in the `ASSET_EXTENSION` pattern. And `isCacheableResponse` stores only responses with status 200, while a plain video file played with seeking is fetched in byte ranges, which return status 206. Offline video would need a deliberate "download this lesson" button that stores one rung in its own cache, shows the size first (a 6-minute lesson at 480p is about 63 MB), and respects the browser's storage quota: a feature of its own, not a caching rule.

For the large service, we chose to transcode every upload into the full five-rung ladder as a graph of per-chunk tasks and to announce a video only when every rung exists, giving up a faster first publish and some storage for videos nobody will watch, because a missing rung causes the stalls viewers notice most and storage is cheap next to egress. For Hoist, we would choose a hosted video service with captions required and no offline video at first, giving up control of the player and offline playback, because video delivery would cost about ten times Hoist's current CDN bill and none of it is the product, while the visualizer already shows that Hoist's best "video" is data.

## Key takeaways

- A video service pays for compute once and for egress on every view, so egress dominates the bill; in this example it is about eight times transcoding.
- Origin load follows the miss rate, not the hit rate: moving from 90% to 95% halves it, and a regional cache tier is the usual way to get there.
- Transcode as a graph of small tasks, one per chunk and rung, with leases, per-task retries and fixed output keys, and announce "ready" only when every rung exists.
- Adaptive bitrate streaming relies on short segments and manifests: start on a low rung, measure throughput, and drop a rung before the buffer empties.
- Keep viewing data off the hot path: count views in memory and flush in batches, and write resume positions every few seconds with an ordering field.

## Try it

Change the mix of viewers and redo the economics in under an hour. Suppose the service moves into television apps: the average delivered bitrate rises from 3 Mbit/s to 5 Mbit/s, and viewers watch 45 minutes a day instead of 30. Redo the estimate with the arithmetic shown: concurrent viewers at peak, egress at peak in Gbit/s, egress a month and its cost at the assumed $0.005 per GB, and origin bandwidth at 90% and 95% hit rates. Then recompute the break-even for the expensive encode from the cost deep dive. Write under 300 words on which parts of the design change, which stay the same, and whether you would now add a sixth, higher rung. End with one sentence of the form "we chose X, giving up Y, because Z". Label every invented number "Assumption", and check your write-up against the [system design doc template](../templates/system-design-doc.md).

## Senior signals

- They start with the bytes: before drawing boxes, they multiply viewers, minutes and bitrate, and name egress and hit rate as the numbers that decide the design.
- They put expensive work where the multiplier is, for example re-encoding only titles that cross a view threshold, and they show the break-even arithmetic.
- They give each path only the guarantees it needs: no lost uploads, no missing rungs, and approximate, batched counters.

---

Next: [Case study: ride matching and dispatch](12-ride-matching-and-dispatch.md)
