"use client";

// External imports
import React, { Suspense, lazy } from "react";

// Internal imports
import { fieldValue, advancedTypes, type AdvancedType } from "./formMapper";
import { Select } from "../fields/select/Select";
import { RichTextEditor } from "../fields/RichTextEditor";
import {
  SignaturePad,
  VoiceInput,
  CameraCapture,
  BarcodeScanner,
} from "../fields/MediaInput";
import {
  AddressAutocomplete,
  CountryPhone,
  MaskedInput,
  SearchInput,
  BaseTextInput,
  Textarea,
} from "../fields/TextInput";
import {
  StrengthPassword,
  PANInput,
  GSTINInput,
  AadhaarInput,
  OTPInput,
  PINInput,
} from "../fields/SecurityInput";
import { SpreadsheetImport } from "../fields/SpreadsheetImport";
import {
  CurrencyInput,
  DecimalInput,
  PercentageInput,
} from "../fields/NumberInput";
import {
  ColorPicker,
  RatingInput,
  TagInput,
  Checkbox,
  CheckboxGroup,
  HiddenInput,
  RadioGroup,
  Slider,
  Switch,
} from "../fields/ChoiceInput";
import { FileInput, MultiFileInput, ImageCrop } from "../fields/FileInput";
import { checkFieldAccess } from "../utils/helpers";
import {
  type SelectProps,
  type CheckboxGroupProps,
  type CheckboxProps,
  type RadioGroupProps,
  type SliderProps,
  type SwitchProps,
  type TextareaProps,
  type TextInputProps,
} from "../types";
import { type DatePickerProps } from "../fields/calendar/DatePicker";

// Types
export type AdvancedProps = {
  [K in AdvancedType]: { type: K } & React.ComponentProps<
    (typeof components)[K]
  >;
}[AdvancedType];

export type FormFieldType =
  | AdvancedType
  | "text"
  | "email"
  | "password"
  | "number"
  | "tel"
  | "url"
  | "textarea"
  | "select"
  | "date"
  | "checkbox"
  | "checkbox-group"
  | "radio"
  | "switch"
  | "slider"
  | "hidden"
  | "readonly";

export type FormFieldProps =
  | AdvancedProps
  | ({
      type: "text" | "email" | "password" | "number" | "tel" | "url";
    } & TextInputProps)
  | ({ type: "readonly" } & Omit<TextInputProps, "type">)
  | ({ type: "textarea" } & TextareaProps)
  | ({ type: "select" } & SelectProps<any>)
  | ({ type: "date" } & DatePickerProps)
  | ({ type: "checkbox" } & CheckboxProps)
  | ({ type: "checkbox-group" } & CheckboxGroupProps)
  | ({ type: "radio" } & RadioGroupProps)
  | ({ type: "switch" } & SwitchProps)
  | ({ type: "slider" } & SliderProps)
  | {
      type: "hidden";
      name: string;
      value?: string | number;
      defaultValue?: string | number;
      id?: string;
    };

// Constants
const components = {
  "rich-text": RichTextEditor,
  signature: SignaturePad,
  address: AddressAutocomplete,
  "country-phone": CountryPhone,
  "password-strength": StrengthPassword,
  voice: VoiceInput,
  pan: PANInput,
  gstin: GSTINInput,
  aadhaar: AadhaarInput,
  camera: CameraCapture,
  "image-crop": ImageCrop,
  scanner: BarcodeScanner,
  import: SpreadsheetImport,
  currency: CurrencyInput,
  decimal: DecimalInput,
  percentage: PercentageInput,
  masked: MaskedInput,
  search: SearchInput,
  otp: OTPInput,
  pin: PINInput,
  color: ColorPicker,
  file: FileInput,
  "multi-file": MultiFileInput,
  tags: TagInput,
  rating: RatingInput,
} satisfies Record<AdvancedType, React.ElementType>;

// Component
/**
 * Renders any specialized ("advanced") field component with normalized values and composite blur handling.
 */
function AdvancedField(props: AdvancedProps) {
  // Derived values
  const { type, ...rest } = props;
  const FieldComponent: React.ElementType = components[type];
  const normalizedValue =
    rest.value === undefined ? undefined : fieldValue(type, rest.value);
  const { onBlur, ...attributes } = rest as typeof rest & {
    onBlur?: () => void;
  };

  // Conditional returns
  if (type === "masked" && (typeof props.mask !== "string" || !props.mask)) {
    return <span role="alert">Masked input requires a mask.</span>;
  }
  if (
    ["currency", "decimal", "percentage", "masked", "search"].includes(type)
  ) {
    const normalizedDefault =
      "defaultValue" in rest && rest.defaultValue !== undefined
        ? fieldValue(type, rest.defaultValue)
        : undefined;
    return (
      <FieldComponent
        {...rest}
        value={normalizedValue}
        defaultValue={normalizedDefault}
      />
    );
  }

  // Render
  return (
    <div
      onBlur={(event) => {
        // Only fire field blur when focus leaves the entire composite control, not between inner inputs.
        if (!event.currentTarget.contains(event.relatedTarget)) {
          onBlur?.();
        }
      }}
    >
      <FieldComponent
        {...attributes}
        disabled={rest.disabled || rest.readOnly}
        value={normalizedValue}
      />
    </div>
  );
}

const LazyDatePicker = /* @__PURE__ */ lazy(() =>
  import("../fields/calendar/DatePicker").then((module) => ({
    default: module.DatePicker,
  })),
);

/**
 * Unified field renderer that enforces role/permission access rules and dispatches to the matching input component.
 */
const FormField: React.FC<FormFieldProps> = (props) => {
  // Conditional returns
  if (props.type === "hidden") {
    return (
      <HiddenInput
        name={props.name}
        value={props.value}
        defaultValue={props.defaultValue}
        id={props.id}
      />
    );
  }

  // Derived values
  const {
    roles,
    permissions,
    permissionResource,
    permissionAction,
    roleAction,
    userRoles,
    userPermissions,
    hasPermission,
    ...cleanProps
  } = props;
  const access = checkFieldAccess({
    roles,
    permissions,
    permissionResource,
    permissionAction,
    roleAction,
    userRoles,
    userPermissions,
    hasPermission,
  });
  const isDisabled =
    Boolean(cleanProps.disabled) ||
    (!access.isAllowed && access.action === "disable");
  const isReadOnly =
    Boolean(cleanProps.readOnly) ||
    (!access.isAllowed && access.action === "readonly");

  // Conditional returns
  if (!access.isAllowed && access.action === "hide") {
    return null;
  }
  if (advancedTypes.includes(cleanProps.type as AdvancedType)) {
    return (
      <AdvancedField
        {...(cleanProps as AdvancedProps)}
        disabled={isDisabled}
        readOnly={isReadOnly}
      />
    );
  }

  // Render
  switch (cleanProps.type) {
    case "textarea": {
      const { type: _type, ...rest } = cleanProps;
      return <Textarea {...rest} disabled={isDisabled} readOnly={isReadOnly} />;
    }
    case "select": {
      const { type: _type, ...rest } = cleanProps;
      return <Select {...rest} disabled={isDisabled} readOnly={isReadOnly} />;
    }
    case "date": {
      const { type: _type, ...rest } = cleanProps;
      return (
        <Suspense fallback={null}>
          <LazyDatePicker
            {...rest}
            disabled={isDisabled}
            readOnly={isReadOnly}
          />
        </Suspense>
      );
    }
    case "checkbox": {
      const { type: _type, ...rest } = cleanProps;
      return (
        <Checkbox
          {...rest}
          disabled={isDisabled || isReadOnly}
          readOnly={isReadOnly}
        />
      );
    }
    case "checkbox-group": {
      const { type: _type, ...rest } = cleanProps;
      return <CheckboxGroup {...rest} disabled={isDisabled || isReadOnly} />;
    }
    case "radio": {
      const { type: _type, ...rest } = cleanProps;
      return <RadioGroup {...rest} disabled={isDisabled || isReadOnly} />;
    }
    case "switch": {
      const { type: _type, ...rest } = cleanProps;
      return <Switch {...rest} disabled={isDisabled || isReadOnly} />;
    }
    case "slider": {
      const { type: _type, ...rest } = cleanProps;
      return <Slider {...rest} disabled={isDisabled || isReadOnly} />;
    }
    case "readonly": {
      const { type: _type, ...rest } = cleanProps;
      return (
        <BaseTextInput {...rest} type="text" disabled={isDisabled} readOnly />
      );
    }
    default:
      return (
        <BaseTextInput
          {...(cleanProps as TextInputProps)}
          disabled={isDisabled}
          readOnly={isReadOnly}
        />
      );
  }
};

/**
 * Convenience wrapper around `Select` pre-configured for searching and creating new options.
 */
const Autocomplete: React.FC<SelectProps<any>> = (props) => (
  <Select isSearchable allowCreate {...props} />
);

// Export
export {
  DecimalInput,
  CurrencyInput,
  PercentageInput,
  type NumericFormatProps,
} from "../fields/NumberInput";
export {
  MaskedInput,
  SearchInput,
  applyMask,
  type MaskedInputProps,
  type SearchInputProps,
} from "../fields/TextInput";
export { ImageCrop } from "../fields/FileInput";
export {
  OTPInput,
  PINInput,
  type OTPInputProps,
} from "../fields/SecurityInput";
export {
  RatingInput,
  ColorPicker,
  TagInput,
  type RatingInputProps,
  type ColorPickerProps,
  type TagInputProps,
} from "../fields/ChoiceInput";
export {
  FileInput,
  MultiFileInput,
  type FileInputProps,
} from "../fields/FileInput";
export { Frame, useExtra, type ExtraProps } from "../fields/FieldWrapper";
export { RichTextEditor } from "../fields/RichTextEditor";
export {
  passwordScore,
  StrengthPassword,
  PANInput,
  GSTINInput,
  AadhaarInput,
} from "../fields/SecurityInput";
export { AddressAutocomplete, CountryPhone } from "../fields/TextInput";
export * from "../fields/MediaInput";
export * from "../fields/SpreadsheetImport";
export {
  FormFieldWrapper,
  type FormFieldWrapperProps,
} from "../fields/FieldWrapper";
export {
  BaseTextInput,
  TextInput,
  EmailInput,
  PasswordInput,
  PhoneInput,
  URLInput,
  ReadonlyField,
} from "../fields/TextInput";
export { NumberInput } from "../fields/NumberInput";
export { Textarea } from "../fields/TextInput";
export {
  Checkbox,
  CheckboxGroup,
  Radio,
  RadioGroup,
  Switch,
  Slider,
  HiddenInput,
} from "../fields/ChoiceInput";
export {
  FormLayout,
  FormSection,
  FormRow,
  FormItem,
  FormActions,
  type FormLayoutProps,
  type FormSectionProps,
  type FormItemProps,
  type FormActionsProps,
} from "./FormLayout";
export type * from "../types";
export type { AdvancedType, InputSettings } from "./formMapper";
export default AdvancedField;
export { FormField, Autocomplete };
