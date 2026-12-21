import { ColumnData } from "./column-data.js";
import { Rubric } from "./rubric.js";

/**
 * Connects index.html to the desk's data. The page's forms and buttons call these
 * methods, and so does the assistant's actions module.
 *
 * Operations return plain JSON: a refusal is {ok: false, reason, field} and changes
 * nothing. Focus moves and form clearing stay in the form and button handlers; an
 * operation only clears the error message its own panel showed before.
 *
 * State kept in the page: the scorecards worked out in this tab, the shortlist and the
 * locked draft cards, with a version that rises on every change.
 */
export class DeskPage {
  /** Page-only facts the assistant reads, by topic, with the id of the element holding each. */
  static FACTS = {
    about: "about",
    demo: "demo-note",
    scoring: "scoring-note",
    drafting: "drafting-note",
    contact: "contact",
  };

  /** The form field each refusal can focus, per panel. */
  static FIELD_IDS = {
    score: { topicId: "score-topicId" },
    shortlist: { topicId: "shortlist-topicId", note: "shortlist-note" },
    draft: { topicId: "draft-topicId", thesis: "draft-thesis" },
  };

  /**
   * Create the page controller.
   *
   * :param doc: the page's document
   */
  constructor(doc) {
    this.doc = doc;
    // Rises on every change to the scorecards, the shortlist or the draft cards.
    this.version = 0;
    // Scorecards worked out in this tab, by topic id.
    this.evaluations = {};
    // Shortlist entries: {topicId, note}.
    this.shortlist = [];
    // Locked draft cards: {id, topicId, title, thesis, outline, status}.
    this.drafts = [];
    // The topic whose scorecard the page shows.
    this.selectedTopicId = null;
    // The newest locked draft card, shown in its own panel.
    this.latestDraftId = null;
  }

  /**
   * Render the rubric, the topics, the shortlist and the draft cards, then connect the forms.
   */
  start() {
    this.renderRubric();
    this.fillTopicSelect(this.byId("score-topicId"));
    this.fillTopicSelect(this.byId("shortlist-topicId"));
    this.renderTopics();
    this.renderScorecard();
    this.renderShortlist();
    this.renderDrafts();
    this.byId("score-form").addEventListener("submit", this.scoreSubmit.bind(this));
    this.byId("shortlist-form").addEventListener("submit", this.shortlistSubmit.bind(this));
    this.byId("draft-form").addEventListener("submit", this.draftSubmit.bind(this));
  }

  /**
   * Read the page state for the assistant. It leaves out nothing: this desk has no other
   * visitors' records.
   *
   * :return: the state as plain JSON
   */
  readState() {
    return {
      version: this.version,
      rubricSummary: {
        version: ColumnData.RUBRIC.version,
        title: ColumnData.RUBRIC.title,
        summary: ColumnData.RUBRIC.summary,
        pillars: ColumnData.RUBRIC.pillars.map((pillar) => ({
          id: pillar.id,
          name: pillar.name,
          weight: pillar.weight,
          question: pillar.question,
        })),
        bands: ColumnData.RUBRIC.bands.map((band) => ({ min: band.min, grade: band.grade, advice: band.advice })),
      },
      topics: this.topicsState(),
      shortlist: this.shortlistState(),
      drafts: this.draftsState(),
      latestDraft: this.latestDraftState(),
      selectedTopicId: this.selectedTopicId,
      pageFacts: this.pageFacts(),
      limits: ColumnData.LIMITS,
      howToScore: "Scores come only from website_evaluate_topic; never work out a total yourself.",
    };
  }

  /**
   * Describe every candidate topic, with its record and any scorecard worked out so far.
   *
   * :return: the topics as plain JSON
   */
  topicsState() {
    return ColumnData.TOPICS.map((topic) => {
      const score = this.evaluations[topic.id];
      return {
        id: topic.id,
        title: topic.title,
        source: topic.source,
        category: topic.category,
        claim: topic.claim,
        angle: topic.angle,
        summary: topic.summary,
        stakes: topic.stakes,
        audience: topic.audience || "(no reader named)",
        evidence: topic.evidence.map((item) => ({ label: item.label, kind: item.kind, source: item.source })),
        counterpoints: topic.counterpoints.slice(),
        overlap: topic.overlap.slice(),
        shortlisted: this.isShortlisted(topic.id),
        scorecard: score ? { total: score.total, grade: score.grade, gaps: score.gaps.slice() } : null,
        hasLockedDraft: this.drafts.some((draft) => draft.topicId === topic.id),
      };
    });
  }

  /**
   * Describe the shortlist with fresh scores, best first by the order they were added.
   *
   * :return: the shortlist entries
   */
  shortlistState() {
    return this.shortlist.map((entry, index) => {
      const topic = Rubric.topic(entry.topicId);
      const score = Rubric.score(topic);
      return {
        rank: index + 1,
        topicId: topic.id,
        title: topic.title,
        note: entry.note,
        total: score.total,
        grade: score.grade,
      };
    });
  }

  /**
   * Describe the locked draft cards made in this tab.
   *
   * :return: the draft cards
   */
  draftsState() {
    return this.drafts.map((draft) => ({
      id: draft.id,
      topicId: draft.topicId,
      title: draft.title,
      thesis: draft.thesis,
      outline: draft.outline.map((part) => ({ heading: part.heading, text: part.text })),
      status: draft.status,
    }));
  }

  /**
   * Describe the newest locked draft card, or null when none is shown.
   *
   * :return: the draft card, or null
   */
  latestDraftState() {
    const draft = this.drafts.find((entry) => entry.id === this.latestDraftId);
    return draft ? this.draftsState().find((entry) => entry.id === draft.id) : null;
  }

  /**
   * Read the facts that only the page's HTML holds, such as the demo note and contact.
   *
   * :return: the facts by topic, each with its text and links
   */
  pageFacts() {
    return DeskPage.factsIn(this.doc);
  }

  /**
   * Read the page's facts from a document of the page: the page itself, or the copy the
   * action bridge fetches.
   *
   * :param doc: the page's document
   * :return: the facts by topic, each with its text and links
   */
  static factsIn(doc) {
    const facts = {};
    for (const [topic, id] of Object.entries(DeskPage.FACTS)) {
      facts[topic] = DeskPage.fact(doc.getElementById(id));
    }
    return facts;
  }

  /**
   * Read one page element's text and the address of each link in it.
   *
   * :param element: the element
   * :return: the text and the links
   */
  static fact(element) {
    const links = [];
    for (const link of element.querySelectorAll("a")) {
      links.push({ text: DeskPage.plain(link.textContent), href: link.href });
    }
    return { text: DeskPage.plain(element.textContent), links: links };
  }

  /**
   * Collapse runs of whitespace in page text.
   *
   * :param text: the raw text
   * :return: one clean line
   */
  static plain(text) {
    return String(text || "").replace(/\s+/g, " ").trim();
  }

  /**
   * Say whether a topic is on the shortlist.
   *
   * :param topicId: the topic's id
   * :return: true when it is on the shortlist
   */
  isShortlisted(topicId) {
    return this.shortlist.some((entry) => entry.topicId === topicId);
  }

  /**
   * Score one topic against the column constitution rubric and show its scorecard.
   *
   * :param topicId: the topic's id
   * :return: {ok: true, version, scorecard}, or a refusal
   */
  scoreTopic(topicId) {
    const topic = Rubric.topic(topicId);
    if (!topic) {
      return { ok: false, reason: "There is no topic with that id on the desk.", field: "topicId" };
    }
    const scorecard = Rubric.score(topic);
    this.evaluations[topic.id] = scorecard;
    this.selectedTopicId = topic.id;
    this.version += 1;
    this.clearError("score");
    this.renderTopics();
    this.renderScorecard();
    this.renderShortlist();
    this.announce(`${topic.title} scored ${scorecard.total} out of 100: ${scorecard.grade}.`);
    return { ok: true, version: this.version, scorecard: scorecard };
  }

  /**
   * Put a topic on the shortlist, with an optional short note.
   *
   * :param topicId: the topic's id
   * :param note: an optional note of up to 120 characters
   * :return: {ok: true, version, entry, shortlist}, or a refusal
   */
  addToShortlist(topicId, note = "") {
    const topic = Rubric.topic(topicId);
    if (!topic) {
      return { ok: false, reason: "There is no topic with that id on the desk.", field: "topicId" };
    }
    if (this.isShortlisted(topic.id)) {
      return { ok: false, reason: `"${topic.title}" is already on the shortlist.`, field: "topicId" };
    }
    if (this.shortlist.length >= ColumnData.LIMITS.maxShortlistSize) {
      return {
        ok: false,
        reason: `The shortlist holds at most ${ColumnData.LIMITS.maxShortlistSize} topics. Remove one first.`,
        field: "topicId",
      };
    }
    const trimmed = String(note ?? "").trim();
    if (trimmed.length > ColumnData.LIMITS.maxShortlistNoteLength) {
      return {
        ok: false,
        reason: `Keep a shortlist note to ${ColumnData.LIMITS.maxShortlistNoteLength} characters or fewer.`,
        field: "note",
      };
    }
    this.shortlist.push({ topicId: topic.id, note: trimmed });
    this.version += 1;
    this.clearError("shortlist");
    this.renderShortlist();
    this.renderTopics();
    this.announce(`Added "${topic.title}" to the shortlist.`);
    return {
      ok: true,
      version: this.version,
      entry: { topicId: topic.id, title: topic.title, note: trimmed },
      shortlist: this.shortlistState(),
    };
  }

  /**
   * Take a topic off the shortlist.
   *
   * :param topicId: the topic's id
   * :return: {ok: true, version, shortlist}, or a refusal
   */
  removeFromShortlist(topicId) {
    const index = this.shortlist.findIndex((entry) => entry.topicId === topicId);
    if (index < 0) {
      return { ok: false, reason: "That topic is not on the shortlist.", field: "topicId" };
    }
    const topic = Rubric.topic(topicId);
    this.shortlist.splice(index, 1);
    this.version += 1;
    this.clearError("shortlist");
    this.renderShortlist();
    this.renderTopics();
    this.announce(`Removed "${topic.title}" from the shortlist.`);
    return { ok: true, version: this.version, shortlist: this.shortlistState() };
  }

  /**
   * Trim a thesis the way the desk stores it.
   *
   * :param value: the thesis the visitor or the model gave
   * :return: the trimmed thesis
   */
  static cleanThesis(value) {
    return String(value ?? "").trim();
  }

  /**
   * The id the next locked draft card will get.
   *
   * :return: such as DC-001
   */
  nextDraftId() {
    return `DC-${String(this.drafts.length + 1).padStart(3, "0")}`;
  }

  /**
   * Work out the three sections of a draft card from the topic's own record.
   *
   * :param topic: the candidate topic
   * :param thesis: the trimmed thesis
   * :return: the outline as a list of {heading, text}
   */
  outlineFor(topic, thesis) {
    const evidence = topic.evidence.length
      ? topic.evidence.map((item) => `${item.label} (${item.source})`).join("; ")
      : "No evidence recorded yet: flag this gap.";
    const counterpoint = topic.counterpoints.length
      ? topic.counterpoints[0]
      : "No counterpoint recorded yet: flag this gap.";
    return [
      { heading: "Claim", text: thesis },
      { heading: "Evidence", text: evidence },
      { heading: "Counterpoint", text: counterpoint },
    ];
  }

  /**
   * The read-only check for locking a draft card. The operation and the confirmation
   * dialog both call it, so they agree.
   *
   * :param args: the call's arguments, with topicId, thesis and expectedVersion
   * :return: {ok: true, details}, or a refusal with a reason and a field
   */
  checkDraftCard(args) {
    const topic = Rubric.topic(args.topicId);
    if (!topic) {
      return { ok: false, reason: "There is no topic with that id on the desk.", field: "topicId" };
    }
    if (!this.isShortlisted(topic.id)) {
      return {
        ok: false,
        reason: `"${topic.title}" is not on the shortlist. Add it to the shortlist before locking a draft card.`,
        field: "topicId",
      };
    }
    const thesis = DeskPage.cleanThesis(args.thesis);
    const min = ColumnData.LIMITS.minThesisLength;
    const max = ColumnData.LIMITS.maxThesisLength;
    if (thesis.length < min || thesis.length > max) {
      return { ok: false, reason: `Give the draft card a thesis of ${min} to ${max} characters.`, field: "thesis" };
    }
    const existing = this.drafts.find((draft) => draft.topicId === topic.id);
    if (existing) {
      return {
        ok: false,
        reason: `"${topic.title}" already has a locked draft card (${existing.id}).`,
        field: "topicId",
      };
    }
    if (!Number.isInteger(args.expectedVersion) || args.expectedVersion !== this.version) {
      return {
        ok: false,
        reason: "The desk changed since you looked. Read the desk again and pass the current version.",
        field: "expectedVersion",
      };
    }
    const outline = this.outlineFor(topic, thesis);
    return {
      ok: true,
      details: {
        cardId: this.nextDraftId(),
        topicId: topic.id,
        topic: topic.title,
        thesis: thesis,
        evidenceSection: outline[1].text,
        counterpointSection: outline[2].text,
      },
    };
  }

  /**
   * Lock a draft card for a shortlisted topic. This cannot be undone on the page.
   *
   * :param args: the call's arguments, with topicId, thesis and expectedVersion
   * :return: {ok: true, version, draft}, or a refusal
   */
  createDraftCard(args) {
    const check = this.checkDraftCard(args);
    if (!check.ok) {
      return check;
    }
    const topic = Rubric.topic(args.topicId);
    const thesis = DeskPage.cleanThesis(args.thesis);
    const draft = {
      id: check.details.cardId,
      topicId: topic.id,
      title: topic.title,
      thesis: thesis,
      outline: this.outlineFor(topic, thesis),
      status: "locked",
    };
    this.drafts.push(draft);
    this.latestDraftId = draft.id;
    this.version += 1;
    this.clearError("draft");
    this.renderDrafts();
    this.renderShortlist();
    this.announce(`Locked draft card ${draft.id} for "${topic.title}".`);
    return {
      ok: true,
      version: this.version,
      draft: {
        id: draft.id,
        topicId: draft.topicId,
        title: draft.title,
        thesis: draft.thesis,
        outline: draft.outline.map((part) => ({ heading: part.heading, text: part.text })),
        status: draft.status,
      },
    };
  }

  /**
   * The rubric form's submit: score the chosen topic.
   *
   * :param event: the form's submit event
   */
  scoreSubmit(event) {
    event.preventDefault();
    const result = this.scoreTopic(this.value("score-topicId"));
    if (!result.ok) this.showError("score", result);
  }

  /**
   * The shortlist form's submit: add the chosen topic with its note.
   *
   * :param event: the form's submit event
   */
  shortlistSubmit(event) {
    event.preventDefault();
    const result = this.addToShortlist(this.value("shortlist-topicId"), this.value("shortlist-note"));
    if (!result.ok) {
      this.showError("shortlist", result);
      return;
    }
    this.byId("shortlist-note").value = "";
  }

  /**
   * The draft card form's submit: lock a card for the chosen shortlisted topic.
   *
   * :param event: the form's submit event
   */
  draftSubmit(event) {
    event.preventDefault();
    const result = this.createDraftCard({
      topicId: this.value("draft-topicId"),
      thesis: this.value("draft-thesis"),
      expectedVersion: this.version,
    });
    if (!result.ok) {
      this.showError("draft", result);
      return;
    }
    this.byId("draft-thesis").value = "";
  }

  /**
   * A topic card's "Score with rubric" button.
   *
   * :param topicId: the topic's id
   */
  scoreClick(topicId) {
    const result = this.scoreTopic(topicId);
    if (!result.ok) this.showError("score", result);
  }

  /**
   * A topic card's "Add to shortlist" button.
   *
   * :param topicId: the topic's id
   */
  addClick(topicId) {
    const result = this.addToShortlist(topicId, "");
    if (!result.ok) this.showError("shortlist", result);
  }

  /**
   * A "Remove from shortlist" button.
   *
   * :param topicId: the topic's id
   */
  removeClick(topicId) {
    const result = this.removeFromShortlist(topicId);
    if (!result.ok) this.showError("shortlist", result);
  }

  /**
   * Show a refusal under one panel and, when the field has an input, move focus to it.
   * Only handlers call this, never the operations.
   *
   * :param panel: "score", "shortlist" or "draft"
   * :param result: the refusal, with reason and field
   */
  showError(panel, result) {
    const message = this.byId(`${panel}-error`);
    message.textContent = result.reason;
    message.hidden = false;
    const fieldId = (DeskPage.FIELD_IDS[panel] || {})[result.field];
    if (fieldId) {
      this.byId(fieldId).focus();
    }
  }

  /**
   * Clear the refusal message a panel showed before, without moving focus.
   *
   * :param panel: "score", "shortlist" or "draft"
   */
  clearError(panel) {
    const message = this.byId(`${panel}-error`);
    message.textContent = "";
    message.hidden = true;
  }

  /**
   * Announce a short status line for screen readers.
   *
   * :param text: the line
   */
  announce(text) {
    this.byId("status").textContent = text;
  }

  /**
   * Fill a select with a placeholder and every candidate topic.
   *
   * :param select: the select element
   */
  fillTopicSelect(select) {
    select.replaceChildren(new Option("Choose a topic", ""));
    for (const topic of ColumnData.TOPICS) {
      select.append(new Option(`${topic.title} (${topic.id})`, topic.id));
    }
  }

  /**
   * Read an element's value by id.
   *
   * :param id: the element's id
   * :return: its value
   */
  value(id) {
    return this.byId(id).value;
  }

  /**
   * Return the element with this id.
   *
   * :param id: the element's id
   * :return: the element
   */
  byId(id) {
    return this.doc.getElementById(id);
  }

  /**
   * Create a detached element with text and an optional class.
   *
   * :param tag: the tag name
   * :param text: the text, or "" for none
   * :param className: the class name, or "" for none
   * :return: the element
   */
  element(tag, text = "", className = "") {
    const node = this.doc.createElement(tag);
    if (className) node.className = className;
    if (text !== "") node.textContent = text;
    return node;
  }

  /**
   * Create a button with a click handler.
   *
   * :param label: the button's text
   * :param onClick: the click handler
   * :return: the button
   */
  button(label, onClick) {
    const node = this.element("button", label, "small");
    node.type = "button";
    node.addEventListener("click", onClick);
    return node;
  }

  /**
   * Render the rubric's pillars and checks.
   */
  renderRubric() {
    const list = this.byId("rubric-list");
    list.replaceChildren();
    for (const pillar of ColumnData.RUBRIC.pillars) {
      const card = this.element("article", "", "pillar");
      const head = this.element("div", "", "pillar-head");
      head.append(this.element("h3", pillar.name), this.element("span", `${pillar.weight} pts`, "pillar-weight"));
      card.append(head, this.element("p", pillar.question, "pillar-question"));
      const checks = this.element("ul", "", "checks");
      for (const check of pillar.checks) {
        const item = this.element("li");
        item.append(this.element("strong", `${check.points} pts · ${check.label}`), this.element("span", check.rule, "check-rule"));
        checks.append(item);
      }
      card.append(checks);
      list.append(card);
    }
  }

  /**
   * Render the candidate topic cards.
   */
  renderTopics() {
    const list = this.byId("topic-list");
    list.replaceChildren();
    for (const topic of ColumnData.TOPICS) {
      const card = this.element("article", "", "topic");
      card.append(this.element("h3", topic.title));
      card.append(this.element("p", `${topic.source} · ${topic.category} · stakes: ${topic.stakes} · for ${topic.audience || "no named reader"}`, "meta"));
      card.append(this.element("p", topic.summary));
      card.append(this.element("p", `Angle: ${topic.angle}`, "angle"));
      const overlap = topic.overlap.length ? topic.overlap.join(", ") : "none";
      card.append(this.element("p", `Evidence ${topic.evidence.length} · Counterpoints ${topic.counterpoints.length} · Overlap: ${overlap}`, "record"));
      const score = this.evaluations[topic.id];
      if (score) {
        const gaps = score.gaps.length ? `gaps: ${score.gaps.join("; ")}` : "no gaps";
        card.append(this.element("p", `Scored ${score.total}/100: ${score.grade} — ${gaps}`, "topic-score"));
      }
      const actions = this.element("div", "", "topic-actions");
      actions.append(this.button("Score with rubric", () => this.scoreClick(topic.id)));
      if (this.isShortlisted(topic.id)) {
        actions.append(this.button("Remove from shortlist", () => this.removeClick(topic.id)));
      } else {
        actions.append(this.button("Add to shortlist", () => this.addClick(topic.id)));
      }
      card.append(actions);
      list.append(card);
    }
  }

  /**
   * Render the scorecard of the selected topic.
   */
  renderScorecard() {
    const panel = this.byId("scorecard");
    panel.replaceChildren();
    const topicId = this.selectedTopicId;
    const card = topicId ? this.evaluations[topicId] : null;
    if (!card) {
      panel.append(this.element("p", "Score a topic to see its scorecard here.", "placeholder"));
      return;
    }
    const topic = Rubric.topic(topicId);
    panel.append(this.element("h3", `${topic.title}: ${card.total}/100 — ${card.grade}`));
    panel.append(this.element("p", card.advice, "note"));
    for (const pillar of card.pillars) {
      const block = this.element("div", "", "score-pillar");
      block.append(this.element("p", `${pillar.name}: ${pillar.earned} of ${pillar.weight}`, "score-line"));
      const checks = this.element("ul", "", "checks");
      for (const check of pillar.checks) {
        const mark = check.passed ? "PASS" : "GAP";
        checks.append(this.element("li", `${mark} · ${check.label} (${check.earned}/${check.points})`));
      }
      block.append(checks);
      panel.append(block);
    }
  }

  /**
   * Render the shortlist and refresh the draft form's topic choices.
   */
  renderShortlist() {
    const holder = this.byId("shortlist-list");
    const entries = this.shortlistState();
    holder.replaceChildren();
    this.byId("shortlist-count").textContent = `${entries.length} on the shortlist`;
    if (entries.length === 0) {
      holder.append(this.element("p", "No topics on the shortlist yet.", "placeholder"));
    } else {
      const list = this.element("ol", "", "shortlist");
      for (const entry of entries) {
        const item = this.element("li", "", "shortlist-item");
        item.append(this.element("strong", `${entry.rank}. ${entry.title}`), this.element("span", ` — ${entry.total}/100, ${entry.grade}`, "grade"));
        if (entry.note) item.append(this.element("p", `Note: ${entry.note}`, "note"));
        item.append(this.button("Remove from shortlist", () => this.removeClick(entry.topicId)));
        list.append(item);
      }
      holder.append(list);
    }
    this.renderDraftTopicSelect();
  }

  /**
   * Rebuild the draft form's topic select from the shortlist.
   */
  renderDraftTopicSelect() {
    const select = this.byId("draft-topicId");
    select.replaceChildren(new Option("Choose a shortlisted topic", ""));
    for (const entry of this.shortlistState()) {
      select.append(new Option(`${entry.title} (${entry.topicId})`, entry.topicId));
    }
  }

  /**
   * Render the locked draft cards and the newest one in its own panel.
   */
  renderDrafts() {
    const holder = this.byId("draft-list");
    holder.replaceChildren();
    if (this.drafts.length === 0) {
      holder.append(this.element("p", "No draft cards locked yet.", "placeholder"));
    } else {
      for (const draft of this.drafts) {
        const card = this.element("article", "", "draft-card");
        card.append(this.element("h3", `${draft.id} · ${draft.title}`));
        card.append(this.element("p", `Status: ${draft.status}`, "meta"));
        for (const part of draft.outline) {
          card.append(this.element("p", `${part.heading}: ${part.text}`, "outline-part"));
        }
        holder.append(card);
      }
    }
    const latest = this.byId("latest-draft");
    latest.replaceChildren();
    const draft = this.drafts.find((entry) => entry.id === this.latestDraftId);
    if (!draft) {
      latest.append(this.element("p", "A locked draft card appears here.", "placeholder"));
      return;
    }
    latest.append(this.element("h3", `Draft card ${draft.id} — ${draft.title}`));
    for (const part of draft.outline) {
      latest.append(this.element("p", `${part.heading}: ${part.text}`, "outline-part"));
    }
  }
}
