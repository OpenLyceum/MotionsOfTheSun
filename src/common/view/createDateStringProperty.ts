/**
 * createDateStringProperty.ts
 *
 * Localized "month day" text ("May 27", "27 mai", "27 de mayo"). The word order
 * comes from the `controls.datePattern` string, and the result follows both the
 * date and the locale.
 */

import { DerivedProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { StringUtils } from "scenerystack/phetcommon";
import { StringManager } from "../../i18n/StringManager.js";
import type { MonthDay } from "../calendar.js";

export const createDateStringProperty = (monthDayProperty: TReadOnlyProperty<MonthDay>): TReadOnlyProperty<string> => {
  const { months, datePatternStringProperty } = StringManager.getInstance().getControlStrings();
  const monthNameProperties = [
    months.januaryStringProperty,
    months.februaryStringProperty,
    months.marchStringProperty,
    months.aprilStringProperty,
    months.mayStringProperty,
    months.juneStringProperty,
    months.julyStringProperty,
    months.augustStringProperty,
    months.septemberStringProperty,
    months.octoberStringProperty,
    months.novemberStringProperty,
    months.decemberStringProperty,
  ];

  return DerivedProperty.deriveAny([monthDayProperty, datePatternStringProperty, ...monthNameProperties], () => {
    const { monthIndex, day } = monthDayProperty.value;
    return StringUtils.fillIn(datePatternStringProperty.value, {
      month: monthNameProperties[monthIndex]?.value ?? "",
      day,
    });
  });
};
