import { assign } from "min-dash";
import {
  existsExternalLabel,
  getNewExternalLabelBounds,
  getLabel,
  getLabelAttribute,
  isValidLabel,
  requiresExternalLabel,
} from "./LabelUtil";
import { MODELER_PREFIX } from "../util/constants";
import {
  EMBEDDED_LABEL_PADDING,
  EXTERNAL_LABEL_PADDING,
  EXTERNAL_LABEL_WIDTH,
} from "../util/LabelLayout";

export default class CustomLabelEditing {
  constructor(eventBus, canvas, directEditing, commandStack, textRenderer) {
    this._commandStack = commandStack;
    this._canvas = canvas;
    this._textRenderer = textRenderer;

    directEditing.registerProvider(this);

    eventBus.on("element.dblclick", function (event) {
      directEditing.activate(event.element);
    });

    // complete on followup canvas operation
    eventBus.on(
      [
        "autoPlace.start",
        "canvas.viewbox.changing",
        "drag.init",
        "element.mousedown",
        "popupMenu.open",
      ],
      function (event) {
        if (directEditing.isActive()) {
          directEditing.complete();
        }
      },
    );

    // cancel on command stack changes (= when some other action is done)
    eventBus.on("commandStack.changed", function () {
      if (directEditing.isActive()) {
        directEditing.cancel();
      }
    });

    eventBus.on("create.end", 500, function (event) {
      const context = event.context;
      const element = context.shape;

      if (!context.canExecute) {
        return;
      }

      // Pasted elements keep their labels; do not open the editor for them
      // (diagram-js copy-paste sets this hint)
      if (context.hints && context.hints.createElementsBehavior === false) {
        return;
      }

      directEditing.activate(element);
    });

    eventBus.on("autoPlace.end", 500, function (event) {
      directEditing.activate(event.shape);
    });
  }

  activate(element) {
    // Elements without a label attribute (e.g. the root) have nothing to edit
    if (!getLabelAttribute(element)) {
      return;
    }

    const text = getLabel(element);

    const editingBox = this.getEditingBBox(element);

    let options = {};

    // CustomModelerTodo: Assign label options per element type.
    if (element.type === `${MODELER_PREFIX}:Transition`) {
      assign(options, {
        centerVertically: true,
      });
    }

    if (
      element.type === `${MODELER_PREFIX}:Place` ||
      element.type === `${MODELER_PREFIX}:Arc`
    ) {
      assign(options, {
        autoResize: true,
      });
    }

    const context = {
      text: text,
      bounds: editingBox.bounds,
      style: editingBox.style,
      options: options,
    };

    return context;
  }

  getEditingBBox(element) {
    const canvas = this._canvas;
    const zoom = canvas.zoom();

    // Relevant if label is external
    const target = element.label || element;

    const bbox = canvas.getAbsoluteBBox(target);

    // Default bounds
    let bounds = { x: bbox.x, y: bbox.y };

    const defaultStyle = this._textRenderer.getDefaultStyle();
    const externalStyle = this._textRenderer.getExternalStyle();

    const zoomedDefaultFontSize = defaultStyle.fontSize * zoom;
    const zoomedExternalFontSize = externalStyle.fontSize * zoom;
    const defaultLineHeight = defaultStyle.lineHeight;
    const externalLineHeight = externalStyle.lineHeight;

    // Default style
    let style = {
      fontFamily: defaultStyle.fontFamily,
      fontWeight: defaultStyle.fontWeight,
    };

    // Internal labels for transitions
    // CustomModelerTodo: Set style for label editing boxes
    if (element.type === `${MODELER_PREFIX}:Transition`) {
      assign(bounds, {
        width: bbox.width,
        height: bbox.height,
      });

      // Same padding as when rendering, so the text does not move
      const padding = EMBEDDED_LABEL_PADDING * zoom + "px";

      assign(style, {
        fontSize: zoomedDefaultFontSize + "px",
        lineHeight: defaultLineHeight,
        paddingTop: padding,
        paddingBottom: padding,
        paddingLeft: padding,
        paddingRight: padding,
      });
    }

    // External labels: the box surrounds the existing label, or the bounds
    // a new label will get, so the text stays in place when it is committed
    let labelBBox;

    if (target.labelTarget) {
      labelBBox = bbox;
    } else if (requiresExternalLabel(target) && !existsExternalLabel(target)) {
      labelBBox = canvas.getAbsoluteBBox(getNewExternalLabelBounds(element));
    }

    if (labelBBox) {
      const width = EXTERNAL_LABEL_WIDTH * zoom;
      const paddingTop = EXTERNAL_LABEL_PADDING.top * zoom;
      const paddingBottom = EXTERNAL_LABEL_PADDING.bottom * zoom;

      assign(bounds, {
        width: width,
        height: labelBBox.height + paddingTop + paddingBottom,
        x: labelBBox.x + labelBBox.width / 2 - width / 2,
        y: labelBBox.y - paddingTop,
      });

      assign(style, {
        fontSize: zoomedExternalFontSize + "px",
        lineHeight: externalLineHeight,
        paddingTop: paddingTop + "px",
        paddingBottom: paddingBottom + "px",
      });
    }

    return { bounds: bounds, style: style };
  }

  update(element, newLabel) {
    // Reject invalid input silently; the label keeps its old text
    if (!isValidLabel(element, newLabel)) {
      return;
    }

    this._commandStack.execute("element.updateLabel", {
      element: element,
      newLabel: newLabel,
    });
  }
}

CustomLabelEditing.$inject = [
  "eventBus",
  "canvas",
  "directEditing",
  "commandStack",
  "textRenderer",
];
