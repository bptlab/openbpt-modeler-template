import BaseLayouter from "diagram-js/lib/layout/BaseLayouter";
import { connectRectangles } from "diagram-js/lib/layout/ManhattanLayout";
import { getMid } from "diagram-js/lib/layout/LayoutUtil";

// The corners around which self-loops go, in the order in which new loops of
// a shape take them. "b:l" leaves the shape at the bottom and enters it again
// from the left, i.e. it goes around the bottom-left corner.
const LOOP_CORNERS = ["b:l", "l:t", "t:r", "r:b"];

const OPPOSITE_SIDE = { t: "b", r: "l", b: "t", l: "r" };

// How far the end of a connection may lie outside its shape
const DOCKING_TOLERANCE = 2;

/**
 * Lays out connections when they are created and when one of their ends
 * changes: when a connected shape is moved or resized, or the connection is
 * reconnected. CustomUpdater then crops the ends at the shapes' outlines.
 *
 * - A connection runs from start to end as with diagram-js' BaseLayouter:
 *   from the given points, otherwise from the centers of its shapes. It keeps
 *   its bendpoints.
 * - A self-loop (source === target) goes around a corner of its shape. It
 *   keeps its corner; a new loop takes the first corner that no other loop
 *   of the shape uses. It docks between the middle of each side and the
 *   corner, so loops sharing a side do not overlap and the middle of each
 *   side stays free, e.g. for a label. Bendpoints moved by the user are
 *   reset.
 * - A loop that is reconnected to another shape becomes a straight line.
 *
 * Connections are only laid out here when an end changes; moving bendpoints
 * or moving a connection together with both its shapes does not call this.
 *
 * CustomModelerTodo: Lay out connection types differently if needed, e.g.
 * with right angles only (cf. ManhattanLayout and bpmn-js' BpmnLayouter).
 */
export default class CustomLayouter extends BaseLayouter {
  layoutConnection(connection, hints) {
    hints = hints || {};

    const source = hints.source || connection.source;
    const target = hints.target || connection.target;
    const waypoints = hints.waypoints || connection.waypoints;

    if (source === target) {
      return layoutLoop(connection, source, waypoints);
    }

    const [start, end] = super.layoutConnection(connection, hints);

    // The bendpoints of a former loop only make sense around its shape
    const wasLoop =
      isLoopOn(connection.waypoints, source) ||
      isLoopOn(connection.waypoints, target);

    const bendpoints = wasLoop || !waypoints ? [] : waypoints.slice(1, -1);

    return [start, ...bendpoints, end];
  }
}

// helpers //////////

function layoutLoop(connection, shape, waypoints) {
  // When previewing a change, the loop is a copy with the same waypoints
  const takenCorners = getLoops(shape)
    .filter((loop) => loop !== connection && !hasWaypoints(loop, waypoints))
    .map((loop) => getLoopCorner(loop.waypoints));

  const isFree = (corner) => !takenCorners.includes(corner);

  const currentCorner = getLoopCorner(waypoints);

  // If all corners are taken, loops overlap
  const corner =
    currentCorner && isFree(currentCorner)
      ? currentCorner
      : LOOP_CORNERS.find(isFree) || currentCorner || LOOP_CORNERS[0];

  // The start docks on the first side, moved towards the second one, and
  // the end the other way round
  const [startSide, endSide] = corner.split(":");
  const mid = getMid(shape);

  return connectRectangles(
    shape,
    shape,
    moveTowards(mid, endSide, shape),
    moveTowards(mid, startSide, shape),
    { preferredLayouts: [corner] },
  );
}

// Moves the point a quarter of the shape's size towards the given side
function moveTowards(point, side, shape) {
  const dx = Math.round(shape.width / 4);
  const dy = Math.round(shape.height / 4);

  return {
    x: point.x + (side === "l" ? -dx : side === "r" ? dx : 0),
    y: point.y + (side === "t" ? -dy : side === "b" ? dy : 0),
  };
}

function getLoops(shape) {
  return (shape.outgoing || []).filter((connection) => {
    return connection.target === shape;
  });
}

/**
 * Returns the corner a self-loop goes around, e.g. "b:l" if it leaves its
 * shape at the bottom and re-enters it from the left, or undefined if the
 * waypoints do not form such a loop. It is read from the directions of the
 * first and last segments, so moving or resizing the shape does not change it.
 *
 * @param {Point[]} waypoints
 *
 * @return {string|undefined}
 */
export function getLoopCorner(waypoints) {
  if (!waypoints || waypoints.length < 3) {
    return;
  }

  const startSide = getDirection(waypoints[0], waypoints[1]);
  const endSide =
    OPPOSITE_SIDE[
      getDirection(
        waypoints[waypoints.length - 2],
        waypoints[waypoints.length - 1],
      )
    ];

  const corner = `${startSide}:${endSide}`;

  return LOOP_CORNERS.includes(corner) ? corner : undefined;
}

function getDirection(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;

  if (Math.abs(dx) > Math.abs(dy)) {
    return dx > 0 ? "r" : "l";
  }

  return dy > 0 ? "b" : "t";
}

// Whether the waypoints start and end at the shape
function isLoopOn(waypoints, shape) {
  if (!shape || !waypoints || waypoints.length < 3) {
    return false;
  }

  return (
    isAt(waypoints[0], shape) && isAt(waypoints[waypoints.length - 1], shape)
  );
}

function isAt(point, shape) {
  return (
    point.x >= shape.x - DOCKING_TOLERANCE &&
    point.x <= shape.x + shape.width + DOCKING_TOLERANCE &&
    point.y >= shape.y - DOCKING_TOLERANCE &&
    point.y <= shape.y + shape.height + DOCKING_TOLERANCE
  );
}

function hasWaypoints(connection, waypoints) {
  const own = connection.waypoints;

  return (
    !!waypoints &&
    own.length === waypoints.length &&
    own.every((point, i) => {
      return point.x === waypoints[i].x && point.y === waypoints[i].y;
    })
  );
}
