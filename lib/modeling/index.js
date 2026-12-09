import CustomElementFactory from "./CustomElementFactory";
import CustomUpdater from "./CustomUpdater";
import CustomLabelEditing from "./CustomLabelEditing";
import CustomLayouter from "./CustomLayouter";
import BehaviorModule from "./behavior";

import CroppingConnectionDocking from "diagram-js/lib/layout/CroppingConnectionDocking";
import CommandModule from "diagram-js/lib/command";
import LabelSupportModule from "diagram-js/lib/features/label-support";
import RulesModule from "diagram-js/lib/features/rules";
import DirectEditingModule from "diagram-js-direct-editing";
import CustomModeling from "./CustomModeling";
import ElementFactory from "./ElementFactory";

export default {
  __init__: [
    "modeling",
    "elementFactory",
    "customUpdater",
    "customLabelEditing",
  ],
  __depends__: [
    BehaviorModule,
    CommandModule,
    DirectEditingModule,
    LabelSupportModule,
    RulesModule,
  ],
  elementFactory: ["type", ElementFactory],
  customElementFactory: ["type", CustomElementFactory],
  customUpdater: ["type", CustomUpdater],
  customLabelEditing: ["type", CustomLabelEditing],
  modeling: ["type", CustomModeling],
  connectionDocking: ["type", CroppingConnectionDocking],
  layouter: ["type", CustomLayouter],
};
