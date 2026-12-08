import CustomTreeWalker from "./CustomTreeWalker";

/**
 * Draws the given diagram of the definitions on the canvas.
 *
 * Elements that cannot be drawn are skipped and reported as warnings.
 * If the diagram as a whole cannot be drawn, the returned promise rejects;
 * the error then carries the warnings collected so far as `error.warnings`.
 *
 * @return {Promise<{ warnings: Array<{ message: string, context: Object }> }>}
 */
export function importDiagram(modeler, definitions, rootDiagram) {
  let importer;
  let eventBus;
  let translate;

  const warnings = [];

  /**
   * Walk the diagram semantically, importing (=drawing)
   * all elements you encounter.
   */
  function render(definitions, rootDiagram) {
    const visitor = {
      root: function (element) {
        return importer.add(element);
      },
      element: function (element, parentShape) {
        return importer.add(element, parentShape);
      },
      error: function (message, context) {
        warnings.push({ message: message, context: context });
      },
    };

    const walker = new CustomTreeWalker(visitor, translate);

    // traverse xml document model,
    // starting at definitions
    walker.handleDefinitions(definitions, rootDiagram);
  }

  return new Promise(function (resolve, reject) {
    try {
      importer = modeler.get("customImporter");
      eventBus = modeler.get("eventBus");
      translate = modeler.get("translate");

      eventBus.fire("import.render.start", { definitions: definitions });

      render(definitions, rootDiagram);

      eventBus.fire("import.render.complete", {
        error: null,
        warnings: warnings,
      });

      return resolve({ warnings: warnings });
    } catch (e) {
      e.warnings = warnings;
      return reject(e);
    }
  });
}
