import { getBusinessObject } from "../../util/Util";
import { isLabel } from "../../modeling/LabelUtil";

const LOW_PRIORITY = 750;

/**
 * Copies the business objects of copied elements: on paste, each element gets
 * a copy of its original business object (see `ModdleCopy`), while external
 * labels share the business object of their pasted element.
 */
export default function CommonCopyPaste(
  customElementFactory,
  eventBus,
  moddleCopy,
) {
  eventBus.on("copyPaste.copyElement", LOW_PRIORITY, function (context) {
    const { descriptor, element } = context;

    descriptor.oldBusinessObject = getBusinessObject(element);
    descriptor.type = element.type;

    if (isLabel(descriptor)) {
      return descriptor;
    }
  });

  eventBus.on("copyPaste.pasteElement", function (context) {
    const { cache, descriptor } = context;
    const oldBusinessObject = descriptor.oldBusinessObject;

    // do NOT copy business object if external label
    if (isLabel(descriptor)) {
      descriptor.businessObject = getBusinessObject(
        cache[descriptor.labelTarget],
      );
      return;
    }

    const newBusinessObject = customElementFactory.create(
      oldBusinessObject.$type,
    );

    descriptor.businessObject = moddleCopy.copyElement(
      oldBusinessObject,
      newBusinessObject,
    );

    delete descriptor.oldBusinessObject;
  });
}

CommonCopyPaste.$inject = ["customElementFactory", "eventBus", "moddleCopy"];
