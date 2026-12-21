import { ColumnData } from "./column-data.js";

/**
 * Applies the column constitution rubric to candidate topics.
 *
 * The rules live in ColumnData.RUBRIC; this class only reads them. A scorecard is plain
 * JSON, so the page, the site actions and the action bridge all return the same shape.
 */
export class Rubric {
  /** The fewest characters a fair counterpoint needs (see the steel_counterpoint check). */
  static FAIR_COUNTERPOINT_LENGTH = 40;

  /** The fewest characters a concrete evidence detail needs (see the concrete_detail check). */
  static CONCRETE_DETAIL_LENGTH = 30;

  /** The fewest characters a distinct angle needs (see the distinct_angle check). */
  static DISTINCT_ANGLE_LENGTH = 30;

  /**
   * Return a fresh copy of the rubric rules.
   *
   * :return: The rubric as plain JSON data.
   */
  static rules() {
    return JSON.parse(JSON.stringify(ColumnData.RUBRIC));
  }

  /**
   * Find a candidate topic by its id.
   *
   * :param topicId: The topic's id.
   * :return: The topic, or null when no topic has that id.
   */
  static topic(topicId) {
    for (const topic of ColumnData.TOPICS) {
      if (topic.id === topicId) {
        return topic;
      }
    }
    return null;
  }

  /**
   * List the ids of every candidate topic, for a schema enum.
   *
   * :return: The topic ids.
   */
  static topicIds() {
    return ColumnData.TOPICS.map((topic) => topic.id);
  }

  /**
   * Award the points for one rubric check on one topic.
   *
   * :param checkId: The check's id from ColumnData.RUBRIC.
   * :param topic: The candidate topic.
   * :param points: The check's full point value.
   * :return: The points earned.
   */
  static checkPoints(checkId, topic, points) {
    const evidence = Array.isArray(topic.evidence) ? topic.evidence : [];
    const counterpoints = Array.isArray(topic.counterpoints) ? topic.counterpoints : [];
    const overlap = Array.isArray(topic.overlap) ? topic.overlap : [];
    switch (checkId) {
      case "primary_source":
        return evidence.some((item) => item.kind === "primary" || item.kind === "data") ? points : 0;
      case "second_source":
        return new Set(evidence.map((item) => item.source)).size >= 2 ? points : 0;
      case "concrete_detail": {
        const detailed = evidence.filter((item) => String(item.detail || "").length >= Rubric.CONCRETE_DETAIL_LENGTH);
        return detailed.length >= 2 ? points : 0;
      }
      case "rival_view":
        return counterpoints.length >= 1 ? points : 0;
      case "steel_counterpoint":
        return counterpoints.some((text) => text.length >= Rubric.FAIR_COUNTERPOINT_LENGTH) ? points : 0;
      case "no_overlap":
        if (overlap.length === 0) return points;
        return overlap.length === 1 ? 5 : 0;
      case "distinct_angle":
        return String(topic.angle || "").length >= Rubric.DISTINCT_ANGLE_LENGTH ? points : 0;
      case "stakes_level":
        if (topic.stakes === "high") return 10;
        if (topic.stakes === "medium") return 5;
        return 0;
      case "named_reader":
        return String(topic.audience || "").trim().length > 0 ? points : 0;
      default:
        return 0;
    }
  }

  /**
   * Score one topic against the rubric.
   *
   * :param topic: The candidate topic.
   * :return: The scorecard: total out of 100, grade, advice, each pillar with its checks
   *   and earned points, and the list of missing checks.
   */
  static score(topic) {
    const pillarCards = [];
    const gaps = [];
    let total = 0;
    for (const pillar of ColumnData.RUBRIC.pillars) {
      let earnedInPillar = 0;
      const checks = [];
      for (const check of pillar.checks) {
        const earned = Rubric.checkPoints(check.id, topic, check.points);
        earnedInPillar += earned;
        if (earned < check.points) {
          gaps.push(check.label);
        }
        checks.push({
          id: check.id,
          label: check.label,
          points: check.points,
          earned: earned,
          passed: earned === check.points,
        });
      }
      total += earnedInPillar;
      pillarCards.push({
        id: pillar.id,
        name: pillar.name,
        weight: pillar.weight,
        earned: earnedInPillar,
        checks: checks,
      });
    }
    const band = ColumnData.RUBRIC.bands.find((entry) => total >= entry.min) || ColumnData.RUBRIC.bands.at(-1);
    return {
      topicId: topic.id,
      title: topic.title,
      rubricVersion: ColumnData.RUBRIC.version,
      maxScore: 100,
      total: total,
      grade: band.grade,
      advice: band.advice,
      pillars: pillarCards,
      gaps: gaps,
    };
  }

  /**
   * List the desk's published curated picks with fresh scores, best first.
   *
   * :return: The curated picks as plain JSON data.
   */
  static curatedPicks() {
    const picks = ColumnData.CURATED_PICKS.map((pick) => {
      const topic = Rubric.topic(pick.topicId);
      const scorecard = Rubric.score(topic);
      const strongest = scorecard.pillars.reduce((best, pillar) => (pillar.earned > best.earned ? pillar : best));
      return {
        topicId: topic.id,
        title: topic.title,
        source: topic.source,
        angle: topic.angle,
        total: scorecard.total,
        grade: scorecard.grade,
        strongestPillar: strongest.name,
        note: pick.note,
        gaps: scorecard.gaps,
      };
    });
    picks.sort((a, b) => b.total - a.total);
    return {
      rubricVersion: ColumnData.RUBRIC.version,
      count: picks.length,
      picks: picks.map((pick, index) => Object.assign({ rank: index + 1 }, pick)),
    };
  }
}
