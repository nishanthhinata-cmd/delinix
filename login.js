const $ = (id) => document.getElementById(id);

let confirmation = null;
let recaptchaVerifier = null;
let demoOtp = null;

// Demo mode: false = Real Firebase SMS OTP
const DEMO = false;

function say(message, success = false) {
  $("msg").textContent = message;
  $("msg").className = success ? "msg ok" : "msg";
}

function done(phone) {
  localStorage.setItem("loggedInPhone", phone);
  window.location.replace("index.html");
}

// Send OTP
$("sendOtp").addEventListener("click", async () => {
  const phone = $("phone").value.trim();

  if (!/^[6-9]\d{9}$/.test(phone)) {
    say("Enter a valid 10 digit mobile number.");
    return;
  }

  const sendButton = $("sendOtp");
  sendButton.disabled = true;
  say("Sending OTP...", true);

  try {
    if (DEMO) {
      demoOtp = String(
        Math.floor(100000 + Math.random() * 900000)
      );

      $("shownPhone").textContent = "+91 " + phone;
      $("step1").hidden = true;
      $("step2").hidden = false;
      $("otp").focus();

      say("Demo OTP: " + demoOtp, true);
      return;
    }

    if (!window.firebase || !firebase.auth) {
      throw new Error("Firebase SDK not loaded");
    }

    if (!recaptchaVerifier) {
      recaptchaVerifier = new firebase.auth.RecaptchaVerifier(
        "recaptcha-container",
        { size: "invisible" }
      );
    }

    const appVerifier = recaptchaVerifier;

    confirmation = await firebase.auth().signInWithPhoneNumber(
      "+91" + phone,
      appVerifier
    );

    $("shownPhone").textContent = "+91 " + phone;
    $("step1").hidden = true;
    $("step2").hidden = false;
    $("otp").focus();

    say("OTP sent by SMS.", true);

  } catch (error) {
    console.error(error);
    say("OTP send failed. Check Firebase settings and try again.");

    if (recaptchaVerifier) {
      recaptchaVerifier.clear();
      recaptchaVerifier = null;
    }
  } finally {
    sendButton.disabled = false;
  }
});

// Verify OTP
$("verifyOtp").addEventListener("click", async () => {
  const code = $("otp").value.trim();
  const phone = $("phone").value.trim();

  if (!/^\d{6}$/.test(code)) {
    say("Enter the 6 digit OTP.");
    return;
  }

  try {
    if (DEMO) {
      if (code !== demoOtp) {
        throw new Error("Incorrect OTP");
      }
    } else {
      if (!confirmation) {
        say("Please request OTP first.");
        return;
      }

      await confirmation.confirm(code);
    }

    done(phone);

  } catch (error) {
    console.error(error);
    say("Incorrect OTP. Please try again.");
  }
});

// Change phone number
$("changeNo").addEventListener("click", () => {
  $("step2").hidden = true;
  $("step1").hidden = false;
  $("otp").value = "";
  confirmation = null;
  say("");
});