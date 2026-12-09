import Diagram from "diagram-js";
import { query as domQuery } from "min-dom";
import { innerSVG } from "tiny-svg";
import { MODELER_PREFIX } from "./util/constants";
import CustomModdle from "./moddle";
import { importDiagram } from "./import/Importer";
import { assign, omit } from "min-dash";

export default class BaseViewer extends Diagram {
  constructor(options) {
    const {
      container,
      modules = [],
      additionalModules = [],
      moddleExtensions = {},
    } = options;

    const moddle = new CustomModdle(moddleExtensions);

    // The modeler itself is available as the service "customModeler", but
    // only once it is constructed: services are created during super(),
    // before the instance exists. So services cannot inject it; they get it
    // when they need it, with injector.get("customModeler").
    let instance;

    const staticModules = [
      {
        moddle: ["value", moddle],
        customModeler: [
          "factory",
          function () {
            if (!instance) {
              throw new Error(
                'customModeler is not available while the modeler is constructed; use injector.get("customModeler") later instead of injecting it',
              );
            }
            return instance;
          },
        ],
      },
    ];
    const baseViewerModules = [
      ...modules,
      ...additionalModules,
      ...staticModules,
    ];

    const diagramOptions = assign(
      // Keep the original options, but remove container and modules
      omit(options, [
        "container",
        "modules",
        "additionalModules",
        "moddleExtensions",
      ]),
      {
        canvas: {
          container: container,
        },
        modules: baseViewerModules,
      },
    );

    super(diagramOptions);

    instance = this;
    this._moddle = moddle;
  }

  /**
   * Parses the given XML and draws its diagram.
   *
   * Resolves with the warnings collected while parsing and drawing, e.g. for
   * skipped unknown XML content, unresolved references, or elements that
   * could not be drawn. Rejects if the XML cannot be parsed or the diagram
   * cannot be drawn; the error then carries the warnings collected so far as
   * `error.warnings`.
   *
   * @param {string} xml
   *
   * @return {Promise<{ warnings: Array<Object> }>}
   */
  async importXML(xml) {
    const moddle = this.get("moddle");
    let warnings = [];

    try {
      // hook in pre-parse listeners +
      // allow xml manipulation
      xml = this._emit("import.parse.start", { xml: xml }) || xml;

      let parseResult;

      try {
        parseResult = await moddle.fromXML(
          xml,
          `${MODELER_PREFIX}:Definitions`,
        );
      } catch (error) {
        this._emit("import.parse.failed", { error: error });
        throw error;
      }

      let definitions = parseResult.rootElement;
      const { references, elementsById } = parseResult;
      warnings = warnings.concat(
        removeStrayTypeAttributes(parseResult.warnings),
      );

      const context = {
        references,
        elementsById,
        warnings,
      };

      // hook in post-parse listeners +
      // allow definitions manipulation
      definitions =
        this._emit("import.parse.complete", {
          definitions,
          context,
        }) || definitions;

      this.importDefinitions(definitions);
      this.collectIds(moddle, elementsById);

      const renderResult = await this.showModel(definitions);
      warnings = warnings.concat(renderResult.warnings);

      this._emit("import.done", { error: null, warnings: warnings });

      return { warnings: warnings };
    } catch (error) {
      warnings = warnings.concat(error.warnings || []);
      error.warnings = warnings;

      this._emit("import.done", { error: error, warnings: warnings });

      throw error;
    }
  }

  importDefinitions(definitions) {
    this._definitions = definitions;
  }

  collectIds(moddle, elementsById) {
    // Only reset the IDs once parsing succeeded, so a failed import
    // keeps the IDs of the diagram that is still displayed
    moddle.ids.clear();

    for (let id in elementsById) {
      moddle.ids.claim(id, elementsById[id]);
    }
  }

  showModel(definitions) {
    this.clear();

    // We currently assume that we only import single diagrams
    const rootDiagram = definitions.diagram;
    return importDiagram(this, definitions, rootDiagram);
  }

  /**
   * Serializes the displayed diagram.
   *
   * Resolves with the XML and the warnings collected while serializing, e.g.
   * for attributes with an unknown namespace prefix.
   *
   * @param {Object} [options] moddle-xml options, e.g. `{ format: true }`
   *
   * @return {Promise<{ xml: string, warnings: Array<Object> }>}
   */
  async saveXML(options) {
    options = options || {};

    let definitions = this._definitions;

    if (!definitions) {
      throw new Error("no xml loaded");
    }

    // allow to fiddle around with definitions
    definitions =
      this._emit("saveXML.start", {
        definitions: definitions,
      }) || definitions;

    const result = await this.get("moddle").toXML(definitions, options);
    const warnings = result.warnings;
    let xml = result.xml;

    try {
      xml =
        this._emit("saveXML.serialized", {
          error: null,
          xml: xml,
        }) || xml;

      this._emit("saveXML.done", {
        error: null,
        xml: xml,
      });
    } catch (e) {
      console.error("error in saveXML life-cycle listener", e);
    }

    return { xml: xml, warnings: warnings };
  }

  _emit(type, event) {
    return this.get("eventBus").fire(type, event);
  }

  /**
   * Exports the displayed diagram as SVG.
   *
   * @return {Promise<{ svg: string }>}
   */
  async saveSVG() {
    this._emit("saveSVG.start");
    let svg, err;

    try {
      const canvas = this.get("canvas");

      // Retrieve the layer of the canvas holding all modeled elements
      const contentNode = canvas.getActiveLayer();

      // Get bounds of the layer to determine the overall size of the exported SVG
      const bbox = contentNode.getBBox();
      const { width, height, x, y } = bbox;

      // Derive the layer's content as SVG
      const defsNode = domQuery("defs", canvas._svg);
      const contents = innerSVG(contentNode);
      const defs = defsNode ? "<defs>" + innerSVG(defsNode) + "</defs>" : "";

      svg = `<?xml version="1.0" encoding="utf-8"?>
					<!-- created with diagram-js -->
					<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">
					<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
							width="${width}" height="${height}"
							viewBox="${x} ${y} ${width} ${height}" version="1.1">
						${defs}
						${contents}
					</svg>`;
    } catch (e) {
      err = e;
    }

    this._emit("saveSVG.done", {
      error: err,
      svg: svg,
    });

    if (err) {
      throw err;
    }

    return { svg: svg };
  }
}

// helpers //////////

/**
 * Older versions saved elements created in the editor with their own type as
 * an extra attribute, e.g. `<ptn:place id="Place_1" type="ptn:Place" />`.
 * Removes that attribute, so it is not saved again, together with its
 * "unknown attribute" parse warning. Other unknown attributes are kept.
 *
 * @param {Array<Object>} warnings parse warnings
 *
 * @return {Array<Object>} the remaining warnings
 */
function removeStrayTypeAttributes(warnings) {
  return warnings.filter(function (warning) {
    const { element, property, value } = warning;
    const isStrayType =
      property === "type" && !!element && element.$type === value;

    if (isStrayType) {
      element.set("type", undefined);
    }

    return !isStrayType;
  });
}
