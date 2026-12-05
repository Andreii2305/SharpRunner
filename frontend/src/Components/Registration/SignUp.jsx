import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useToast } from "../Toast/ToastProvider.jsx";
import SignUpComp from "../LoginAndSignUp/SignUpComp.jsx";
import {
  buildApiUrl,
  getHomeRouteForCurrentUser,
  isAuthenticated,
} from "../../utils/auth";


const SignUp = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const submittingRef = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
    requiredAgreement: false,
    researchConsent: false,
  });

  useEffect(() => {
    if (isAuthenticated()) {
      navigate(getHomeRouteForCurrentUser(), { replace: true });
    }
  }, [navigate]);

  const handleChange = (e) => {
    setFieldErrors((current) => ({ ...current, [e.target.name]: "" }));
    setFormError("");
    setFormData({
      ...formData,
      [e.target.name]: e.target.type === "checkbox" ? e.target.checked : e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;

    const nextErrors = {};
    if (!formData.firstName.trim()) nextErrors.firstName = "Enter your first name.";
    if (!formData.lastName.trim()) nextErrors.lastName = "Enter your last name.";
    if (!formData.username.trim()) nextErrors.username = "Choose a username.";
    if (!formData.email.trim()) nextErrors.email = "Enter your email address.";
    if (!formData.password) nextErrors.password = "Create a password.";
    else if (formData.password.length < 6) nextErrors.password = "Use at least 6 characters.";
    if (!formData.confirmPassword) nextErrors.confirmPassword = "Confirm your password.";
    else if (formData.password !== formData.confirmPassword) nextErrors.confirmPassword = "Passwords do not match.";
    setFieldErrors(nextErrors);
    setFormError("");

    if (Object.keys(nextErrors).length > 0) {
      toast.error("Please complete all required fields.");
      return;
    }

    if (!formData.requiredAgreement) {
      const agreementMessage = "Please agree to the Terms & Conditions and acknowledge the Privacy Policy.";
      setFormError(agreementMessage);
      toast.error(agreementMessage);
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const res = await axios.post(buildApiUrl("/api/auth/register"), {
        firstName: formData.firstName,
        lastName: formData.lastName,
        username: formData.username,
        email: formData.email,
        password: formData.password,
        role: "student",
        acceptTerms: formData.requiredAgreement,
        acknowledgePrivacy: formData.requiredAgreement,
        researchConsent: formData.researchConsent,
      });

      toast.success(res.data.message);
      navigate(`/verify-email?email=${encodeURIComponent(res.data.email)}&sent=1`, {
        replace: true,
      });
    } catch (err) {
      if (err.response?.data?.code === "EMAIL_VERIFICATION_PENDING") {
        const email = err.response.data.email || formData.email;
        navigate(`/verify-email?email=${encodeURIComponent(email)}`);
        return;
      }
      const message = err.response?.data?.message || "Registration failed.";
      setFormError(message);
      toast.error(message);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleGoogleLogin = () => {
    window.location.href = buildApiUrl("/api/auth/google");
  };

  return (
    <SignUpComp
      formData={formData}
      handleChange={handleChange}
      handleSubmit={handleSubmit}
      onGoogleLogin={handleGoogleLogin}
      isSubmitting={isSubmitting}
      fieldErrors={fieldErrors}
      formError={formError}
    />
  );
};

export default SignUp;
