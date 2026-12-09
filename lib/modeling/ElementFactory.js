import { assign } from "min-dash";
import BaseElementFactory from "diagram-js/lib/core/ElementFactory";
import { DEFAULT_LABEL_SIZE } from "../util/LabelLayout";

export default class ElementFactory extends BaseElementFactory {
  constructor(customElementFactory) {
    super();
    this._customElementFactory = customElementFactory;
  }

  baseCreate(elementType, attrs) {
    return super.create(elementType, attrs);
  }

  create(elementType, attrs) {
    // Leave label creation to diagram-js
    // Assumes that a label's business object has been assigned elsewhere
    if (elementType === "label") {
      return this.baseCreate(
        elementType,
        assign({ type: "label" }, DEFAULT_LABEL_SIZE, attrs),
      );
    }

    return this.createElement(elementType, attrs);
  }

  /**
   * Creates a root, shape or connection together with its DI, and its
   * business object unless `attrs.businessObject` is given.
   *
   * Only `attrs.type` and `attrs.id` are used to create the business object;
   * all other attrs go to the diagram-js element only. To preset semantic
   * properties, create the business object first and pass it:
   *
   *   const businessObject = customElementFactory.create(type, { name: "p1" });
   *   const shape = elementFactory.createShape({ businessObject });
   *
   * The element's `type` is always the business object's `$type`.
   */
  createElement(elementType, attrs) {
    attrs = attrs || {};

    let businessObject = attrs.businessObject;

    if (!businessObject) {
      if (!attrs.type) {
        throw new Error(`Cannot create ${elementType}: no type given`);
      }

      businessObject = this._customElementFactory.create(
        attrs.type,
        attrs.id ? { id: attrs.id } : {},
      );
    }

    if (!businessObject.di) {
      if (elementType === "root") {
        businessObject.di = this._customElementFactory.createDiPlane(
          businessObject,
          [],
          {
            id: businessObject.id + "_di",
          },
        );
      } else if (elementType === "connection") {
        businessObject.di = this._customElementFactory.createDiEdge(
          businessObject,
          [],
          {
            id: businessObject.id + "_di",
          },
        );
      } else {
        businessObject.di = this._customElementFactory.createDiShape(
          businessObject,
          [],
          {
            id: businessObject.id + "_di",
          },
        );
      }
    }

    if (attrs.di) {
      assign(businessObject.di, attrs.di);
      delete attrs.di;
    }

    const size = this._customElementFactory.defaultSizeForType(businessObject);

    attrs = assign(
      {
        businessObject,
        id: businessObject.id,
      },
      size,
      attrs,
      {
        type: businessObject.$type,
      },
    );

    return this.baseCreate(elementType, attrs);
  }
}

ElementFactory.$inject = ["customElementFactory"];
