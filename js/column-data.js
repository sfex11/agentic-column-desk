// The desk's published data: the column constitution rubric, the candidate topics the
// desk can score, and the editor's curated picks. The page, the site actions and the
// action bridge all read this one module, so every view of the desk agrees.
export class ColumnData {
  /**
   * The column constitution rubric. Scores are worked out from these pillars and checks
   * only (js/rubric.js); the numbers here are the single source of truth.
   */
  static RUBRIC = {
    version: "1.0",
    title: "Column Constitution Rubric",
    summary: "Every column idea is scored out of 100 on four pillars: evidence, counterargument, originality (with a duplication check) and reader stake. Each check passes or fails on the idea's own record, so the same idea always earns the same score.",
    pillars: [
      {
        id: "evidence",
        name: "Evidence",
        weight: 35,
        question: "Does the idea rest on named, checkable material rather than vibes?",
        checks: [
          {
            id: "primary_source",
            points: 15,
            label: "At least one primary or data source",
            rule: "One evidence item is a primary document, dataset or first-hand report (kind primary or data).",
          },
          {
            id: "second_source",
            points: 10,
            label: "Two independent sources",
            rule: "Evidence items come from at least two different sources.",
          },
          {
            id: "concrete_detail",
            points: 10,
            label: "Concrete detail in two or more items",
            rule: "At least two evidence items carry a detail of 30 characters or more.",
          },
        ],
      },
      {
        id: "counterargument",
        name: "Counterargument",
        weight: 25,
        question: "Has the strongest opposing case been stated fairly?",
        checks: [
          {
            id: "rival_view",
            points: 15,
            label: "Names a rival view",
            rule: "At least one counterpoint is recorded.",
          },
          {
            id: "steel_counterpoint",
            points: 10,
            label: "States the rival view fairly",
            rule: "At least one counterpoint is 40 characters or longer.",
          },
        ],
      },
      {
        id: "originality",
        name: "Originality (duplication check)",
        weight: 25,
        question: "Is this new to the desk, and does it take its own angle?",
        checks: [
          {
            id: "no_overlap",
            points: 15,
            label: "No overlap with earlier columns",
            rule: "An idea that overlaps one earlier column earns 5 of 15 points; two or more earn 0.",
          },
          {
            id: "distinct_angle",
            points: 10,
            label: "A distinct angle in one line",
            rule: "The angle is 30 characters or longer.",
          },
        ],
      },
      {
        id: "reader_stake",
        name: "Reader stake",
        weight: 15,
        question: "Why will a reader stop and care?",
        checks: [
          {
            id: "stakes_level",
            points: 10,
            label: "Stakes are high or medium",
            rule: "High stakes earn 10 points, medium 5, low 0.",
          },
          {
            id: "named_reader",
            points: 5,
            label: "Names its reader",
            rule: "The audience is recorded.",
          },
        ],
      },
    ],
    bands: [
      { min: 75, grade: "Strong pick", advice: "Ready for a draft card." },
      { min: 55, grade: "Promising", advice: "Worth a draft card once the gaps are patched." },
      { min: 35, grade: "Needs work", advice: "Fix the gaps before drafting." },
      { min: 0, grade: "Weak", advice: "Do not draft yet." },
    ],
  };

  /**
   * Topics the desk can score. `evidence`, `counterpoints` and `overlap` are the idea's
   * record; the rubric reads them directly.
   */
  static TOPICS = [
    {
      id: "c-deploy-gap",
      title: "Why agent pilots stall before production",
      source: "Crew field notes",
      category: "agents",
      claim: "Most agent pilots die in the gap between a working demo and a reviewed release.",
      angle: "Treat the review gate, not the model, as the thing that decides whether an agent ships.",
      summary: "Twelve platform teams describe the same wall: a prototype that delights in a demo, and a release process that was never written for a non-deterministic tool.",
      stakes: "high",
      audience: "platform leads",
      evidence: [
        {
          label: "Postmortems from 12 agent rollouts",
          kind: "primary",
          source: "internal rollout archive",
          detail: "Twelve teams logged where each pilot stopped; eleven stopped at the review gate, not at model quality.",
        },
        {
          label: "Survey of 340 platform teams",
          kind: "data",
          source: "Crew survey 2026",
          detail: "Fifty-eight percent said no one owns the approval path for an agent that writes to production.",
        },
        {
          label: "Vendor rollout report",
          kind: "report",
          source: "Fieldcloud report",
          detail: "The report lists review latency as the top blocker for agent launches in regulated teams.",
        },
      ],
      counterpoints: [
        "Teams that shipped fast did so by shrinking scope to read-only assistants, so the review gate may be a symptom rather than the cause.",
        "A reviewer who has seen ten deployments may simply be faster; the survey does not measure reviewer skill.",
      ],
      overlap: [],
    },
    {
      id: "c-permission-prompt",
      title: "The permission prompt is the product",
      source: "Product notes",
      category: "tools",
      claim: "Users judge an agent by the quality of the questions it asks before it acts.",
      angle: "Design the approval prompt as the main interface, not as a safety afterthought.",
      summary: "When an agent asks to send an email or delete a file, the prompt is the moment the user decides whether to trust it.",
      stakes: "medium",
      audience: "product managers",
      evidence: [
        {
          label: "Prompt copy test with 1,100 users",
          kind: "data",
          source: "Desk reader panel",
          detail: "Clear verbs in the approval prompt doubled the share of users who read it fully.",
        },
        {
          label: "Vendor usability write-up",
          kind: "report",
          source: "Trustlayer blog",
          detail: "Notes from five usability sessions on agent approval dialogs.",
        },
      ],
      counterpoints: ["Power users want fewer prompts."],
      overlap: [],
    },
    {
      id: "c-benchmark-gap",
      title: "Benchmarks that measure the wrong thing",
      source: "Reader tip",
      category: "research",
      claim: "Leaderboards reward memorized answers, not useful agent work.",
      angle: "Benchmarks are rigged.",
      summary: "A short tip asking whether popular agent benchmarks say anything about everyday reliability.",
      stakes: "high",
      audience: "",
      evidence: [
        {
          label: "One benchmark write-up",
          kind: "report",
          source: "Modelwire blog",
          detail: "A blog post argues that public agent benchmarks leak their test sets.",
        },
      ],
      counterpoints: [],
      overlap: ["The permission prompt is the product"],
    },
    {
      id: "c-team-memory",
      title: "Team memory outlives the agent that wrote it",
      source: "Engineering digest",
      category: "agents",
      claim: "The notes an agent leaves behind matter more than the session that produced them.",
      angle: "Handoff notes written for the next agent, not the next meeting, are the real unit of team memory.",
      summary: "What survives when an assistant session ends: a folder of decisions that the next person, or the next agent, can pick up.",
      stakes: "medium",
      audience: "engineering managers",
      evidence: [
        {
          label: "Runbook review",
          kind: "primary",
          source: "Crew ops archive",
          detail: "Six weeks of handoff notes showed that the shortest entries were the ones colleagues actually reused.",
        },
        {
          label: "Analysis of 1,200 incident logs",
          kind: "data",
          source: "Ops dataset",
          detail: "Incidents with a linked handoff note were resolved 22 percent faster than those without one.",
        },
        {
          label: "Conference talk notes",
          kind: "report",
          source: "AgentOps meetup",
          detail: "A team describes moving from chat history to a written decision log for every agent run.",
        },
      ],
      counterpoints: [
        "Written logs go stale quickly, and an outdated note can mislead the next person more than no note at all.",
        "Small teams talk face to face.",
      ],
      overlap: ["Notes that nobody reads"],
    },
    {
      id: "c-token-bill",
      title: "The token invoice nobody budgeted for",
      source: "Community forum",
      category: "work",
      claim: "The first surprise in an agent rollout is often the bill.",
      angle: "Show the running cost in the approval prompt so the buyer sees what each yes costs.",
      summary: "A forum thread where finance and engineering teams compare notes on unexpected agent spending.",
      stakes: "high",
      audience: "finance leads",
      evidence: [
        {
          label: "Forum thread",
          kind: "anecdote",
          source: "Ops forum",
          detail: "One manager reports a surprise bill.",
        },
      ],
      counterpoints: ["Finance teams disagree."],
      overlap: [],
    },
    {
      id: "c-voice-edit",
      title: "Your voice, edited out by a helpful rewrite",
      source: "Reader letter",
      category: "voices",
      claim: "Polished rewrites sand off the odd details that make a column sound like its author.",
      angle: "Keep a copy of the raw draft beside every rewrite so the author can see what was smoothed away.",
      summary: "What gets lost when a writing assistant rewrites a paragraph: the uneven rhythm, the private joke, the aside that carried the point.",
      stakes: "low",
      audience: "writers",
      evidence: [
        {
          label: "Comparison of 40 edited manuscripts",
          kind: "primary",
          source: "Desk archive",
          detail: "In forty paired drafts, readers could identify the author only forty percent of the time after a rewrite.",
        },
        {
          label: "Interview with a line editor",
          kind: "report",
          source: "Desk interviews",
          detail: "An editor describes removing a sentence that later turned out to be the author's thesis.",
        },
      ],
      counterpoints: ["Readers often prefer the cleaner version, so the loss may matter mainly to the author."],
      overlap: [],
    },
    {
      id: "c-eval-farm",
      title: "Eval farms are the new content farms",
      source: "Leaderboard watch",
      category: "research",
      claim: "Low-paid teams writing answer rubrics for model makers are the quiet labour behind every strong score.",
      angle: "Name the people behind the rubric before trusting the ranking they produce.",
      summary: "Who writes the test questions, who grades them, and what happens when leaderboards compete for volume.",
      stakes: "medium",
      audience: "evaluation engineers",
      evidence: [
        {
          label: "Leaderboard submission audit",
          kind: "data",
          source: "Leaderboard archive",
          detail: "Half the audited submissions cite a rubric vendor with no named graders.",
        },
        {
          label: "Forum thread summary",
          kind: "report",
          source: "Model forum",
          detail: "Graders describe rush.",
        },
      ],
      counterpoints: ["Rubric vendors argue that anonymous grading protects workers from retaliation."],
      overlap: ["Benchmarks that measure the wrong thing"],
    },
  ];

  /**
   * The editor's published curated picks: the topics this desk currently recommends, with
   * the desk's short reason for each.
   */
  static CURATED_PICKS = [
    { topicId: "c-deploy-gap", note: "Editor's pick: every claim has a named source." },
    { topicId: "c-team-memory", note: "Strong counterpoint section; check the overlap note first." },
    { topicId: "c-voice-edit", note: "High evidence, but reader stake stays low until a wider audience is named." },
  ];

  /** Limits the page and the actions share. */
  static LIMITS = {
    minThesisLength: 20,
    maxThesisLength: 240,
    maxShortlistNoteLength: 120,
    maxShortlistSize: 12,
  };

  /** Action names and descriptions shared by the page and the action bridge. */
  static DESCRIPTIONS = {
    getDeskState: "Read the column constitution rubric summary, every candidate topic with its record (claim, angle, evidence, counterpoints and overlap), any scorecard already worked out, the shortlist, the locked draft cards made in this tab, the selected topic and the desk's page facts. Call it before answering about topics, scores, the shortlist or draft cards, and again in each turn that needs it: the visitor can also use the page.",
    getRubricRules: "Read the column constitution rubric in full: its four pillars, every check with its point value and rule, the grading bands and how a total is worked out. Changes nothing. Call it when the visitor asks how an idea is scored or what a pillar checks.",
    listCuratedPicks: "Read the desk's published curated picks: each recommended topic with its rank, total score out of 100, grade, angle, the editor's note and its remaining gaps. Changes nothing. Call it when the visitor asks which topics the desk recommends.",
    evaluateTopic: "Score one candidate topic against the column constitution rubric and show its scorecard on the page. Returns the scorecard (total out of 100, grade, advice, each pillar's earned points and passed checks, and the gaps to fix) with the new version. Call it only when the visitor asks to score a topic.",
    addToShortlist: "Put one candidate topic on the desk's shortlist, with an optional short note. Returns the updated shortlist and version, or ok false with a reason, such as a topic that is already shortlisted or a full shortlist. Call it only when the visitor asks to shortlist a topic.",
    removeFromShortlist: "Take one topic off the desk's shortlist. Returns the updated shortlist and version, or ok false with a reason. Call it only when the visitor asks to remove a shortlisted topic.",
    createDraftCard: "Lock a draft card for a topic that is on the shortlist. First ask the visitor for the thesis (20 to 240 characters) unless they gave one. In the turn you call it, first call website_get_desk_state and wait for its result: this needs its current version, and results from earlier turns are not kept. The browser asks the visitor to confirm. A locked card cannot be edited or removed on the page. Returns the locked card, or ok false with the site's reason.",
  };
}
