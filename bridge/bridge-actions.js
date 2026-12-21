// The actions this site shares with other agent sites, through its action bridge.
// The build names this file in bridge/agent-manifest.json. When another site's assistant
// calls this site, the bridge loads it in a hidden frame on this site's origin, which has
// no page. Only the names in the manifest's "actions.agentTools" reach a partner's agents.
//
// The two reads match the page's own get_rubric_rules and list_curated_picks: same names,
// same input, same result. Both read only published desk data (js/column-data.js and
// js/rubric.js), never the page or anything one visitor did on it.
import { ColumnData } from "../js/column-data.js";
import { Rubric } from "../js/rubric.js";

/**
 * Shares this site's published rubric and curated picks with the site that calls its network.
 *
 * A partner's agent calls them from the partner's page. Each read runs here, in a hidden
 * frame on this site's origin, with this site's own code. Nothing here can see the page or
 * what one visitor did on it, such as a shortlist or a draft card.
 */
class BridgeActions {
  /**
   * The sites allowed to call these reads, as exact origins with the port: the research
   * hub that calls this desk's network.
   */
  static CALLERS = [
    "https://daegu-agent-crew.github.io",
  ];

  /**
   * Register the shared reads.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(BridgeActions.rubricRulesAction());
    actions.register(BridgeActions.curatedPicksAction());
  }

  /**
   * Describe the shared read of the full rubric. Same name, input and result as the
   * page's own get_rubric_rules.
   *
   * :return: The action definition.
   */
  static rubricRulesAction() {
    return {
      name: "get_rubric_rules",
      description: ColumnData.DESCRIPTIONS.getRubricRules,
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.readRubricRules,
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
   * Describe the shared read of the published curated picks. Same name, input and result
   * as the page's own list_curated_picks.
   *
   * :return: The action definition.
   */
  static curatedPicksAction() {
    return {
      name: "list_curated_picks",
      description: ColumnData.DESCRIPTIONS.listCuratedPicks,
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.readCuratedPicks,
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
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
