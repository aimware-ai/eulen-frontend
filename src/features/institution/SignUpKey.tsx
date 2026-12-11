import { useIntl } from "react-intl";
import { Disclosure } from "../../components/disclosure";
import { Input } from "../../components/input";
import { normalizeKey } from "./key";
import type { KeyMessageId } from "./key-messages";
import "./key.css";

/**
 * Sign-up's optional activation key (36-institution.md §6.1): one quiet disclosure above every way of
 * creating the account, so a key typed here goes with Google, Facebook or an email alike. Open and
 * filled in when a key link brought one. Never required. Inside `KeyI18n`.
 */
export function SignUpKey({
  value,
  onValueChange,
  fromLink,
}: {
  value: string;
  onValueChange: (value: string) => void;
  /** A key link filled it in: say it is ready. */
  fromLink: boolean;
}) {
  const intl = useIntl();
  const t = (id: KeyMessageId, values?: Record<string, string>) =>
    intl.formatMessage({ id }, values);
  const key = normalizeKey(value);
  const readAs = key !== "" && key !== value.trim() ? t("key.readAs", { key }) : null;
  return (
    <Disclosure label={t("key.disclosure")} defaultOpen={fromLink}>
      <div className="eulen-key-form" data-place="sign-up">
        {fromLink ? <p className="eulen-key-note">{t("key.signUpReady")}</p> : null}
        <Input
          label={t("key.label")}
          description={readAs ?? t("key.signUpHint")}
          value={value}
          onValueChange={onValueChange}
          dir="ltr"
          name="activation-key"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          autoCapitalize="characters"
          size="lg"
        />
      </div>
    </Disclosure>
  );
}
