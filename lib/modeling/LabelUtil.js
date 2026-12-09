import { getBusinessObject, is, isAny } from "../util/Util";
import { assign } from "min-dash";
import { MODELER_PREFIX } from "../util/constants";
import { DEFAULT_LABEL_SIZE } from "../util/LabelLayout";
import { getMid } from "diagram-js/lib/layout/LayoutUtil";

// Returns the label text of the element as a string, or undefined if its
// type has no label. Non-string values, e.g. numbers, are converted.
export function getLabel(element) {
  const attr = getLabelAttribute(element);
  if (attr) {
    const value = getBusinessObject(element)[attr];
    return value === undefined || value === null ? "" : String(value);
  }
}

// CustomModelerTodo: Usually, the label attribute should be 'name' for standard elements.
// However, if you want a different attribute to serve as the label, specify that here.
export function getLabelAttribute(element) {
  const businessObject = getBusinessObject(element);
  if (
    isAny(businessObject, [
      `${MODELER_PREFIX}:Place`,
      `${MODELER_PREFIX}:Transition`,
    ])
  ) {
    return "name";
  } else if (isAny(businessObject, [`${MODELER_PREFIX}:Arc`])) {
    return "weight";
  }
}

// Sets the label text of the element. An empty text unsets the label
// attribute, so it is not written to the XML.
export function setLabel(element, text) {
  const businessObject = getBusinessObject(element);
  const attr = getLabelAttribute(element);
  if (attr) {
    businessObject.set(attr, isEmptyLabel(text) ? undefined : text);
  }
  return element;
}

// Returns true if the label text is missing or consists of whitespace only
export function isEmptyLabel(text) {
  return text === undefined || text === null || String(text).trim() === "";
}

// Returns true if the user may enter the text as the label of the element.
// An empty text is always valid; it clears the label.
// Labels set from code (modeling.updateLabel, updateProperty) are not checked.
// CustomModelerTodo: Restrict label input per element type here.
// In the example, arc weights must be integers.
export function isValidLabel(element, text) {
  if (isEmptyLabel(text)) {
    return true;
  }

  if (is(element, `${MODELER_PREFIX}:Arc`)) {
    return /^\d+$/.test(text);
  }

  return true;
}

export function isLabel(element) {
  return element && !!element.labelTarget;
}

// Returns the ID of the external label shape of the given element.
// Label IDs exist only on the canvas; they are not stored in the XML.
export function getExternalLabelId(element) {
  return getBusinessObject(element).id + "_label";
}

// Returns true if there exists an external label for the given element
export function existsExternalLabel(element) {
  return isLabel(element.label);
}

// Returns true if labels for that type of element are external
// CustomModelerTodo: Modify this function to return true for elements that
// require external labels.
export function requiresExternalLabel(element) {
  const businessObject = getBusinessObject(element);
  return isAny(businessObject, [
    `${MODELER_PREFIX}:Place`,
    `${MODELER_PREFIX}:Arc`,
  ]);
}

// Returns the distance of a new external label from its element:
// for shapes, the gap between the bottom of the shape and the top of the label;
// for connections, the distance between the line and the center of the label.
// Types not listed get 0, i.e. the label touches the shape or sits on the line.
// CustomModelerTodo: Set the distance for each type with an external label.
export function getExternalLabelDistance(element) {
  if (is(element, `${MODELER_PREFIX}:Place`)) {
    return 7;
  } else if (is(element, `${MODELER_PREFIX}:Arc`)) {
    return 15;
  }
  return 0;
}

// Returns the center of a new external label of the element:
// below a shape, or next to the middle of a connection
export function getExternalLabelMid(element) {
  const distance = getExternalLabelDistance(element);

  if (element.waypoints) {
    // Labels of self-loops go outside the loop, away from its shape
    const awayFrom =
      element.source && element.source === element.target
        ? getMid(element.source)
        : undefined;

    return getFlowLabelPosition(element.waypoints, distance, awayFrom);
  } else {
    return {
      x: element.x + element.width / 2,
      y: element.y + element.height + distance + DEFAULT_LABEL_SIZE.height / 2,
    };
  }
}

// Returns the bounds of a new external label of the element, before it is
// fitted to its text. Every new external label starts here: when a name is
// typed, when a named element is created, and on import without label bounds.
// The editing box of a new label is placed accordingly.
export function getNewExternalLabelBounds(element) {
  const mid = getExternalLabelMid(element);

  return {
    x: mid.x - DEFAULT_LABEL_SIZE.width / 2,
    y: mid.y - DEFAULT_LABEL_SIZE.height / 2,
    width: DEFAULT_LABEL_SIZE.width,
    height: DEFAULT_LABEL_SIZE.height,
  };
}

export function getExternalLabelBounds(businessObject, element) {
  let mid;
  let size;
  let bounds;

  const di = businessObject.di;
  const label = di["label"];

  if (!label || !label.bounds) {
    return getNewExternalLabelBounds(element);
  }

  bounds = label.bounds;

  size = {
    width: Math.max(DEFAULT_LABEL_SIZE.width, bounds.width),
    height: bounds.height,
  };

  mid = {
    x: bounds.x + bounds.width / 2,
    y: bounds.y + bounds.height / 2,
  };

  return assign(
    {
      x: mid.x - size.width / 2,
      y: mid.y - size.height / 2,
    },
    size,
  );
}

// Places the label above the middle of the connection, or to its right if
// the middle segment is vertical. If a point to move away from is given, the
// label goes on the side of the middle segment that faces away from it.
function getFlowLabelPosition(waypoints, distance, awayFrom) {
  // get the waypoints mid
  const mid = waypoints.length / 2 - 1;

  const first = waypoints[Math.floor(mid)];
  const second = waypoints[Math.ceil(mid + 0.01)];

  // get position
  const position = getWaypointsMid(waypoints);

  // calculate angle
  const angle = Math.atan((second.y - first.y) / (second.x - first.x));

  let x = position.x;
  let y = position.y;

  if (Math.abs(angle) < Math.PI / 2) {
    y += awayFrom && position.y > awayFrom.y ? distance : -distance;
  } else {
    x += awayFrom && position.x < awayFrom.x ? -distance : distance;
  }

  return { x: x, y: y };
}

function getWaypointsMid(waypoints) {
  const mid = waypoints.length / 2 - 1;

  const first = waypoints[Math.floor(mid)];
  const second = waypoints[Math.ceil(mid + 0.01)];

  return {
    x: first.x + (second.x - first.x) / 2,
    y: first.y + (second.y - first.y) / 2,
  };
}
