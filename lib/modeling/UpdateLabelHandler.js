import { getMid } from "diagram-js/lib/layout/LayoutUtil";
import { getBusinessObject } from "../util/Util";
import {
  getLabelAttribute,
  getExternalLabelId,
  getNewExternalLabelBounds,
  existsExternalLabel,
  setLabel,
  requiresExternalLabel,
  getLabel,
  isEmptyLabel,
  isLabel,
} from "./LabelUtil";

/**
 * Sets the label text of an element and keeps its external label in sync:
 * creates it for a new text, fits it to the text, and removes it once the
 * text is cleared.
 *
 * The text is not validated here; user input is checked before the command
 * runs (see `isValidLabel` and `CustomLabelEditing#update`).
 */
export default class UpdateLabelHandler {
  constructor(modeling, textRenderer) {
    this._modeling = modeling;
    this._textRenderer = textRenderer;
  }

  setText(element, text) {
    const editedAttribute = getLabelAttribute(element);
    const label =
      element.labels.filter(
        (label) => label.labelAttribute === editedAttribute,
      )[0] ||
      element.label ||
      element;
    const labelTarget = element.labelTarget || element;

    setLabel(label, text);

    return [label, labelTarget];
  }

  preExecute(context) {
    const { element, newLabel } = context;
    const businessObject = element.businessObject;

    // Create external label if necessary
    if (
      !isLabel(element) &&
      !isEmptyLabel(newLabel) &&
      !existsExternalLabel(element) &&
      requiresExternalLabel(element)
    ) {
      const bounds = getNewExternalLabelBounds(element);

      this._modeling.createLabel(element, getMid(bounds), {
        id: getExternalLabelId(businessObject),
        businessObject: businessObject,
        labelAttribute: getLabelAttribute(element),
        width: bounds.width,
        height: bounds.height,
      });
    }
  }

  execute(context) {
    const { element, newLabel } = context;

    // Keep the raw value (e.g. a number or an unset attribute),
    // so that undo restores exactly what was there before
    const attribute = getLabelAttribute(element);
    context.oldLabel = attribute && getBusinessObject(element)[attribute];

    return this.setText(element, newLabel);
  }

  postExecute(context) {
    let { element, newLabel, newBounds } = context;
    const hints = context.hints || {};
    const label = element.label || element;

    // Ignore embedded labels
    if (!isLabel(label)) {
      return;
    }

    // Remove now empty labels
    if (isEmptyLabel(newLabel)) {
      if (hints.removeShape !== false) {
        this._modeling.removeShape(label, { unsetLabel: false });
      }
      return;
    }

    const text = getLabel(label);

    // resize element based on label _or_ pre-defined bounds
    if (typeof newBounds === "undefined") {
      newBounds = this._textRenderer.getExternalLabelBounds(label, text);
    }

    // setting newBounds to false or _null_ will
    // disable the postExecute resize operation
    if (newBounds) {
      this._modeling.resizeShape(label, newBounds, { width: 0, height: 0 });
    }
  }

  revert(context) {
    const { element, oldLabel } = context;
    return this.setText(element, oldLabel);
  }
}

UpdateLabelHandler.$inject = ["modeling", "textRenderer"];
