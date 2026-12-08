import { assign } from "min-dash";
import BaseModeling from "diagram-js/lib/features/modeling/Modeling";
import UpdateLabelHandler from "./UpdateLabelHandler";
import UpdatePropertyHandler from "./UpdatePropertyHandler";

export default class CustomModeling extends BaseModeling {
  constructor(eventBus, elementFactory, commandStack, rules) {
    super(eventBus, elementFactory, commandStack);
    this._rules = rules;
  }

  /**
   * Connects source and target. If `attrs` contains no connection type, the
   * type comes from the `connection.create` rule, as for connections drawn by
   * hand. If that rule does not allow the connection, nothing is created.
   *
   * diagram-js calls this without a type, e.g. when appending a shape.
   */
  connect(source, target, attrs, hints) {
    if (!attrs || !attrs.type) {
      const allowed = this._rules.allowed("connection.create", {
        source,
        target,
      });

      if (!allowed) {
        return;
      }

      if (!allowed.type) {
        throw new Error(
          "The connection.create rule must return the connection type, e.g. { type }",
        );
      }

      attrs = assign({}, attrs, allowed);
    }

    return super.connect(source, target, attrs, hints);
  }

  updateLabel(element, newLabel, newBounds, hints) {
    this._commandStack.execute("element.updateLabel", {
      element: element,
      newLabel: newLabel,
      newBounds: newBounds,
      hints: hints || {},
    });
  }

  updateProperty(element, propertyName, newValue, hints) {
    this._commandStack.execute("element.updateProperty", {
      element: element,
      propertyName: propertyName,
      newValue: newValue,
      hints: hints || {},
    });
  }

  getHandlers() {
    const handlers = super.getHandlers.call(this);
    handlers["element.updateLabel"] = UpdateLabelHandler;
    handlers["element.updateProperty"] = UpdatePropertyHandler;
    return handlers;
  }
}

CustomModeling.$inject = [
  "eventBus",
  "elementFactory",
  "commandStack",
  "rules",
];
