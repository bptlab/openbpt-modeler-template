/**
 * Sets a property of an element's business object.
 *
 * The element is re-rendered after the command, as well as after undo and
 * redo. Changing the label attribute also updates the element's external
 * label (see `LabelBehavior`).
 */
export default class UpdatePropertyHandler {
  execute(context) {
    const { element, propertyName, newValue } = context;
    const businessObject = element.businessObject;

    // Store old value for revert
    context.oldValue = businessObject[propertyName];

    businessObject[propertyName] = newValue;

    // Mark the element as changed, so it is re-rendered
    return [element];
  }

  revert(context) {
    const { element, propertyName, oldValue } = context;

    element.businessObject[propertyName] = oldValue;

    return [element];
  }
}
