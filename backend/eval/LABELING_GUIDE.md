# Labelling guide (for a second labeller)

Thanks for helping. This takes about 30 to 45 minutes. You'll get two CSV files and can open them in Excel or Google Sheets.

**Please don't open `messages.jsonl`, `holdout.jsonl`, or anything else in this folder.** Your work is only useful if you haven't seen the existing examples.

## Task A: label 25 existing messages (about 10 minutes)
Open `blind_holdout.csv`. Each row has a message. Fill in `type`, `urgent` and `people` using the rules below. Don't change `id`, `lang` or `text`. Your labels will be compared with the original author's labels to see how clear these rules are.

## Task B: write and label new messages (about 30 minutes)
Open `new_messages_template.csv`. Write **50 short messages** of the kind someone might send an NGO helpline on WhatsApp, and label each one.

Aim for roughly:
- 20 in English
- 15 in Hinglish (Hindi typed in English letters)
- 10 in Hindi (Devanagari)
- 5 in Marathi, either script

Make them sound real:
- Use short sentences, typos, missing punctuation and mixed languages.
- Vary the details: a number, no number, "my mother", "our whole lane".
- Include some messages that aren't emergencies, and a few that are vague.
- Don't write in your own head as "an example of category X". Imagine a real person with a real problem.

Leave `id` blank. Set `lang` to one of `en`, `hinglish`, `hi`, `mr`, `other`.

## The labels

### type: what the responding volunteer has to bring or do
Pick exactly one:

| type | Use it when the main need is | Examples |
|---|---|---|
| `rescue` | Getting people out of danger: trapped, drowning, buried, inside a fire, swept away | "8 people stuck on the roof in the flood" |
| `medical` | Illness, injury, medicine, a doctor, an ambulance, a hospital | "papa ko tez bukhar hai", "snake bite" |
| `water` | Drinking or usable water: no supply, a dirty supply, a broken pump, a tanker | "nal mein paani nahi" |
| `food` | Food, rations, groceries, milk, cooked meals | "15 families need ration" |
| `shelter` | A place to stay: house destroyed, a roof, tents, tarpaulin, blankets | "ghar gir gaya" |
| `general` | Anything else: electricity, a lost child, cleaning, moving furniture, paperwork | "street light broken" |

If a message mentions more than one need, choose the one a volunteer must handle first to keep people safe. "Flooded house, family trapped inside" is `rescue`, not `shelter`. "Flooded street, no drinking water" is `water`.

### urgent: yes or no
`yes` means someone's life or safety is at risk within the next few hours, whether or not the message says "urgent".
- yes: not breathing, heavy bleeding, unconscious, trapped, drowning, someone in labour on the way to hospital, a child alone at night, out of insulin.
- no: no water for two days, a broken pump, rations needed, a roof damaged but people safe.
- Someone writing "urgent" or "turant" usually means yes, but use your judgement. "Urgent: street light broken" is no.

### people: how many people are affected
- Write the number **only if the message says it or fixes it exactly**:
  - "20 people" is 20, and "Two children" is 2.
  - "Elderly couple" is 2, and "4 bachche aur 2 bade" is 6.
  - "Family of 5" is 5.
  - One described person ("my mother", "an old man", "a snake bite victim") is 1.
- "N families" or "N households" without a size: multiply by 4. So "12 families" is 48.
- Leave it **blank** when the message doesn't say:
  - "the whole village", "residents", "our colony"
  - "a family" with no size
  - houses, huts or buildings without people counted ("6 houses damaged")
- Volunteers asked for are not affected people. "We need 5 volunteers" is blank.

## When you're unsure
Choose your best answer and add a short comment in an extra column called `note`. The import tool ignores that column, but the author will read it.

## Send back
Return both CSV files. Don't edit `messages.jsonl` or `holdout.jsonl`.
