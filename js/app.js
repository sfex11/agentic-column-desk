import { DeskPage } from "./desk-page.js";

/**
 * Starts the desk page. index.html loads this module.
 *
 * App.page is the running page. The assistant's actions and its confirmation dialog use
 * it too, so they share the page's scorecards, shortlist and locked draft cards.
 */
export class App {
  /** The running desk page, set when this module loads. */
  static page = null;

  /**
   * Create the desk page and connect it to the document.
   *
   * :param doc: the page's document
   * :return: the running desk page
   */
  static start(doc) {
    const page = new DeskPage(doc);
    page.start();
    return page;
  }
}

App.page = App.start(document);
