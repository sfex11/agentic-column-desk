// Registers this website's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Each action wraps an operation of the running desk page (App.page) or the rubric
// module. The business rules stay in js/rubric.js and js/desk-page.js. Operations return
// {ok: false, reason, field} when they refuse input, before changing anything. A throw
// is reported as "unknown". js/app.js is imported by the same URL that index.html uses,
// so there is one page state.
import { App } from "./js/app.js";
import { ColumnData } from "./js/column-data.js";
import { Rubric } from "./js/rubric.js";

/**
 * Describes the desk's operations as actions the agents can call.
 *
 * The runtime validates arguments against inputSchema before execute runs, and asks the
 * visitor to confirm "irreversible" actions first.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.deskStateAction());
    actions.register(SiteActions.rubricRulesAction());
    actions.register(SiteActions.curatedPicksAction());
    actions.register(SiteActions.evaluateTopicAction());
    actions.register(SiteActions.addToShortlistAction());
    actions.register(SiteActions.removeFromShortlistAction());
    actions.register(SiteActions.createDraftCardAction());
  }

  /**
   * Describe a topic id argument, limited to the real candidate topics.
   *
   * :return: The schema.
   */
  static topicField() {
    return {
      type: "string",
      enum: Rubric.topicIds(),
      description: "Topic id from website_get_desk_state.",
    };
  }

  /**
   * The read action for the desk's data and the page's state.
   *
   * :return: The action definition.
   */
  static deskStateAction() {
    return {
      name: "get_desk_state",
      description: ColumnData.DESCRIPTIONS.getDeskState,
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.readState,
    };
  }

  /**
   * Return a fresh copy of the page state.
   *
   * :return: The page state as plain JSON data.
   */
  static readState() {
    return App.page.readState();
  }

  /**
   * The read action for the full rubric.
   *
   * :return: The action definition.
   */
  static rubricRulesAction() {
    return {
      name: "get_rubric_rules",
      description: ColumnData.DESCRIPTIONS.getRubricRules,
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.readRubricRules,
    };
  }

  /**
   * Read the rubric rules.
   *
   * :return: The rubric as plain JSON data.
   */
  static readRubricRules() {
    return Rubric.rules();
  }

  /**
   * The read action for the published curated picks.
   *
   * :return: The action definition.
   */
  static curatedPicksAction() {
    return {
      name: "list_curated_picks",
      description: ColumnData.DESCRIPTIONS.listCuratedPicks,
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.readCuratedPicks,
    };
  }

  /**
   * Read the curated picks with fresh scores.
   *
   * :return: The curated picks as plain JSON data.
   */
  static readCuratedPicks() {
    return Rubric.curatedPicks();
  }

  /**
   * A reversible write: score a topic and keep its scorecard.
   *
   * :return: The action definition.
   */
  static evaluateTopicAction() {
    return {
      name: "evaluate_topic",
      description: ColumnData.DESCRIPTIONS.evaluateTopic,
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["topicId"],
        properties: {
          topicId: SiteActions.topicField(),
        },
      },
      execute: SiteActions.evaluateTopic,
    };
  }

  /**
   * Score a topic through the page's own rubric operation.
   *
   * :param args: The validated arguments with topicId.
   * :return: The new version and the scorecard, or a refusal.
   */
  static evaluateTopic(args) {
    return App.page.scoreTopic(args.topicId);
  }

  /**
   * A reversible write: put a topic on the shortlist.
   *
   * :return: The action definition.
   */
  static addToShortlistAction() {
    return {
      name: "add_to_shortlist",
      description: ColumnData.DESCRIPTIONS.addToShortlist,
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["topicId"],
        properties: {
          topicId: SiteActions.topicField(),
          note: {
            type: "string",
            maxLength: 400,
            description: "Optional note for the shortlist entry. The site refuses a note over 120 characters.",
          },
        },
      },
      execute: SiteActions.addToShortlist,
    };
  }

  /**
   * Add a topic to the shortlist through the page's own operation.
   *
   * :param args: The validated arguments with topicId and an optional note.
   * :return: The updated shortlist and version, or a refusal.
   */
  static addToShortlist(args) {
    return App.page.addToShortlist(args.topicId, args.note ?? "");
  }

  /**
   * A reversible write: take a topic off the shortlist.
   *
   * :return: The action definition.
   */
  static removeFromShortlistAction() {
    return {
      name: "remove_from_shortlist",
      description: ColumnData.DESCRIPTIONS.removeFromShortlist,
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["topicId"],
        properties: {
          topicId: SiteActions.topicField(),
        },
      },
      execute: SiteActions.removeFromShortlist,
    };
  }

  /**
   * Remove a topic from the shortlist through the page's own operation.
   *
   * :param args: The validated arguments with topicId.
   * :return: The updated shortlist and version, or a refusal.
   */
  static removeFromShortlist(args) {
    return App.page.removeFromShortlist(args.topicId);
  }

  /**
   * The irreversible operation: lock a draft card for a shortlisted topic.
   *
   * :return: The action definition.
   */
  static createDraftCardAction() {
    return {
      name: "create_draft_card",
      description: ColumnData.DESCRIPTIONS.createDraftCard,
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["topicId", "thesis", "expectedVersion"],
        properties: {
          topicId: SiteActions.topicField(),
          thesis: {
            type: "string",
            minLength: 1,
            maxLength: 400,
            description: "The visitor's thesis for the draft card. The site refuses one under 20 or over 240 characters after trimming, with its reason.",
          },
          expectedVersion: {
            type: "integer",
            minimum: 0,
            description: "The latest desk version in this turn, from website_get_desk_state or from a change made after that read.",
          },
        },
      },
      execute: SiteActions.createDraftCard,
    };
  }

  /**
   * Lock a draft card through the page's own operation.
   *
   * :param args: The validated, visitor-confirmed arguments.
   * :return: The locked card, or a refusal.
   */
  static createDraftCard(args) {
    return App.page.createDraftCard(args);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
