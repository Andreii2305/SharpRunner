import { useRef, useState } from "react";
import { FiMail } from "react-icons/fi";
import DialogShell from "../DialogShell/DialogShell.jsx";
import styles from "./TeacherInviteModal.module.css";

const INITIAL_FORM = { firstName: "", lastName: "", username: "", email: "", password: "" };

export default function TeacherInviteModal({ isSubmitting, errorMessage, onInvite, onClose }) {
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [validationMessage, setValidationMessage] = useState("");
  const firstNameRef = useRef(null);

  const onFieldChange = (event) => {
    const { name, value } = event.target;
    setFormData((current) => ({ ...current, [name]: value }));
    setValidationMessage("");
  };

  const onSubmit = (event) => {
    event.preventDefault();
    if (!Object.values(formData).every((value) => value.trim())) {
      setValidationMessage("Complete all teacher account fields.");
      return;
    }
    if (formData.password.length < 6) {
      setValidationMessage("The temporary password must have at least 6 characters.");
      return;
    }
    onInvite({
      ...formData,
      firstName: formData.firstName.trim(),
      lastName: formData.lastName.trim(),
      username: formData.username.trim(),
      email: formData.email.trim(),
    });
  };

  return (
    <DialogShell
      open
      title="Invite a Teacher"
      description="Create the teacher account and email their login details. A verification code is sent after their first login."
      size="md"
      closeLabel="Close teacher invitation"
      initialFocusRef={firstNameRef}
      dismissDisabled={isSubmitting}
      onRequestClose={onClose}
      panelClassName={styles.dialog}
      bodyClassName={styles.body}
      footer={(
        <>
          <button type="button" className={styles.cancelButton} onClick={onClose} disabled={isSubmitting}>Cancel</button>
          <button type="submit" form="teacher-invite-form" className={styles.inviteButton} disabled={isSubmitting}>
            <FiMail aria-hidden="true" />
            {isSubmitting ? "Sending invite…" : "Send email invite"}
          </button>
        </>
      )}
    >
      <form id="teacher-invite-form" className={styles.form} onSubmit={onSubmit}>
        <div className={styles.nameRow}>
          <label><span>First name</span><input ref={firstNameRef} type="text" name="firstName" value={formData.firstName} onChange={onFieldChange} autoComplete="given-name" disabled={isSubmitting} /></label>
          <label><span>Last name</span><input type="text" name="lastName" value={formData.lastName} onChange={onFieldChange} autoComplete="family-name" disabled={isSubmitting} /></label>
        </div>
        <label><span>Username</span><input type="text" name="username" value={formData.username} onChange={onFieldChange} autoComplete="off" disabled={isSubmitting} /></label>
        <label><span>Email address</span><input type="email" name="email" value={formData.email} onChange={onFieldChange} placeholder="teacher@example.com" autoComplete="email" disabled={isSubmitting} /></label>
        <label><span>Temporary password</span><input type="password" name="password" value={formData.password} onChange={onFieldChange} minLength={6} autoComplete="new-password" disabled={isSubmitting} /><small>This temporary password is included in the existing invitation email.</small></label>
        {(validationMessage || errorMessage) && <p className={styles.error} role="alert">{validationMessage || errorMessage}</p>}
      </form>
    </DialogShell>
  );
}
