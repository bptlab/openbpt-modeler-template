// Label geometry, shared by rendering, direct editing and label positioning.
// Values are in diagram units (pixels at zoom level 1).

// Width at which the text of external labels wraps
export const EXTERNAL_LABEL_WIDTH = 90;

// Size of an external label before it is fitted to its text
export const DEFAULT_LABEL_SIZE = {
  width: EXTERNAL_LABEL_WIDTH,
  height: 20,
};

// Space between the editing box and the text of an external label
export const EXTERNAL_LABEL_PADDING = {
  top: 7,
  bottom: 4,
};

// Space between an element's border and its embedded label,
// both when rendering and when editing it
export const EMBEDDED_LABEL_PADDING = 5;
