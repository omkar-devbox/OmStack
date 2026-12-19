import { useState } from "react";
import {
  AadhaarInput,
  CountryPhone,
  GSTINInput,
  OTPInput,
  PANInput,
  PINInput,
  StrengthPassword,
} from "@omstack/form";
import { FormStatePreview } from "../components/FormStatePreview";

export function SecurityFieldsExample() {
  const [state, setState] = useState({
    password: "",
    otp: "",
    pin: "",
    pan: "",
    gstin: "",
    aadhaar: "",
    phone: "",
  });

  return (
    <div className="pg-split">
      <div className="pg-stack">
        <StrengthPassword
          name="strengthPassword"
          label="Password with strength meter"
          value={state.password}
          onChange={(value: string) => setState((s) => ({ ...s, password: value }))}
        />
        <OTPInput
          name="otp"
          label="OTP verification code"
          value={state.otp}
          onChange={(value: string) => setState((s) => ({ ...s, otp: value }))}
        />
        <PINInput
          name="pin"
          label="Security PIN"
          value={state.pin}
          onChange={(value: string) => setState((s) => ({ ...s, pin: value }))}
        />
        <PANInput
          name="pan"
          label="PAN Number"
          placeholder="ABCDE1234F"
          value={state.pan}
          onChange={(value: string) => setState((s) => ({ ...s, pan: value }))}
        />
        <GSTINInput
          name="gstin"
          label="GSTIN"
          placeholder="27AAPFU0939F1ZV"
          value={state.gstin}
          onChange={(value: string) => setState((s) => ({ ...s, gstin: value }))}
        />
        <AadhaarInput
          name="aadhaar"
          label="Aadhaar Number"
          value={state.aadhaar}
          onChange={(value: string) => setState((s) => ({ ...s, aadhaar: value }))}
        />
        <CountryPhone
          name="phone"
          label="Country Phone"
          value={state.phone}
          onChange={(value: string) => setState((s) => ({ ...s, phone: value }))}
        />
      </div>

      <FormStatePreview values={state} />
    </div>
  );
}
