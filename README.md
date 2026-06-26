#  CloudWatch Sherlock
### *When something breaks in AWS, let AI find out why — automatically.*

---

##  What is this?

**CloudWatch Sherlock** is a demo project that shows how AWS can detect, investigate, and explain errors **on its own** using artificial intelligence.

You send requests to an API. Some of them fail on purpose. The failed messages pile up in a queue. An alarm fires. And then — without any human intervention — **AWS CloudWatch launches an AI investigation** and produces a full incident report explaining what went wrong, why, and what to do next.

No more waking up at 3 AM staring at dashboards.

---

## 🗺️ How it works

```
You → API Gateway → Producer Lambda → SQS Queue → Consumer Lambda
                          ↓                              ↓
                    (fails if random              (fails if random
                    number > 8)                   number > 5)
                          ↓                              ↓
                        DLQ  ←————————————————————————————
                          ↓
                   CloudWatch Alarm
                     (DLQ > 0 msgs)
                          ↓
               🤖 AI Investigation starts
                          ↓
                   📋 Incident Report
```

### The flow explained simply

1. **You hit an endpoint** — the API generates a random number between 1 and 10
2. **If the number is too high** (> 8), the Producer rejects it and sends it straight to the error queue
3. **If the number is in the middle** (6–8), it passes to the next step but the Consumer rejects it there
4. **Numbers 1–5** go all the way through without a problem ✅
5. **When errors pile up**, the CloudWatch alarm wakes up
6. **The AI takes over** — it reads logs, traces, metrics, and produces a root cause analysis

---

## 🏗️ What's deployed in AWS

| Component | Role |
|---|---|
| **API Gateway** | The front door — receives your requests |
| **Producer Lambda** | Processes the request, sends to queue or rejects |
| **SQS Queue** | Holds messages waiting to be processed |
| **Consumer Lambda** | Processes messages from the queue |
| **Dead Letter Queue (DLQ)** | Catches all the failed messages |
| **CloudWatch Alarm** | Watches the DLQ — fires when errors appear |
| **SNS Topic** | Sends alarm notifications (email, Slack, etc.) |
| **CloudWatch Investigation** | 🤖 AI that analyzes the incident automatically |

---

## 📊 Observability stack

Every layer of this project is fully observable:

- **X-Ray tracing** — see the full journey of each request
- **CloudWatch Logs** — every Lambda prints detailed logs
- **CloudWatch Metrics** — queue depths, error rates, durations
- **CloudWatch Alarm** — instant notification when things go wrong
- **AI Investigation** — automated root cause analysis
