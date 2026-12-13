import React, { useState } from "react";
import "./warm-ledger-sign-in.css";

function ArrowIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3 8h10m-4-4 4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg
      width="18"
      height="20"
      viewBox="0 0 18 20"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M9 1.5 16 4v5.2c0 4.1-2.8 7.3-7 9.3-4.2-2-7-5.2-7-9.3V4l7-2.5Z"
        stroke="currentColor"
        strokeWidth="1.35"
      />
      <path
        d="m6.2 9.7 1.8 1.8 3.9-4"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function WarmLedgerSignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [failures, setFailures] = useState(0);
  const [notice, setNotice] = useState("");
  const locked = failures >= 3;

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked) return;
    const next = failures + 1;
    setFailures(next);
    setNotice(
      next >= 3
        ? "Access is resting after three unsuccessful attempts. Please try again in 15 minutes."
        : "Those details don't quite match. Check them and try once more.",
    );
  }

  return (
    <div className="wl-signin">
      <header className="wl-topbar">
        <a
          className="wl-brand"
          href="#"
          onClick={(event) => event.preventDefault()}
        >
          <span className="wl-brandmark">C</span>
          <span>
            CashPlus <i>/</i> <b>Admin Studio</b>
          </span>
        </a>
        <div className="wl-topmeta">
          <span className="wl-secure">
            <span /> Private team access
          </span>
          <a href="#" onClick={(event) => event.preventDefault()}>
            Public website <ArrowIcon />
          </a>
        </div>
      </header>

      <main className="wl-main">
        <div className="wl-eyebrow">
          <span>THE CASHPLUS WORKROOM</span>
          <span className="wl-rule" />
        </div>
        <section className="wl-panel" aria-label="Admin Studio sign in">
          <div className="wl-formside">
            <div className="wl-intro">
              <span className="wl-overline">A place for the team</span>
              <h1>
                Welcome
                <br />
                back <em>in.</em>
              </h1>
              <p>
                Sign in to tend to pages, media, and the details that keep
                CashPlus moving.
              </p>
            </div>

            {notice && (
              <div
                className={`wl-alert ${locked ? "is-locked" : ""}`}
                role="alert"
              >
                <span className="wl-alertmark">{locked ? "!" : "×"}</span>
                <span>{notice}</span>
              </div>
            )}

            <form className="wl-form" onSubmit={submit}>
              <label className="wl-field">
                <span>Email address</span>
                <input
                  type="email"
                  autoComplete="username"
                  placeholder="you@cashplus.demo"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  disabled={locked}
                />
              </label>
              <label className="wl-field">
                <span>Password</span>
                <input
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  disabled={locked}
                />
              </label>
              <div className="wl-formmeta">
                <label className="wl-remember">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(event) => setRemember(event.target.checked)}
                  />
                  <span className="wl-check" />
                  Remember me for 30 days
                </label>
                <span className="wl-attempts">
                  {failures > 0 && !locked ? `${3 - failures} tries left` : ""}
                </span>
              </div>
              <button className="wl-submit" type="submit" disabled={locked}>
                <span>{locked ? "Access resting" : "Enter the Studio"}</span>
                <ArrowIcon />
              </button>
            </form>

            <div className="wl-invite">
              <span>New to the team?</span>
              <a href="#" onClick={(event) => event.preventDefault()}>
                Use your invitation code <ArrowIcon />
              </a>
            </div>
          </div>

          <aside className="wl-side">
            <div className="wl-sidehead">
              <div className="wl-shield">
                <ShieldIcon />
              </div>
              <span>A CONSIDERED SPACE</span>
            </div>
            <div className="wl-sidecopy">
              <div className="wl-index">
                01 <span>—</span> TEAM ONLY
              </div>
              <h2>
                Good work
                <br />
                starts <em>secure.</em>
              </h2>
              <p>
                Admin Studio is kept for invited CashPlus teammates. Your role
                quietly shapes what you can see and change.
              </p>
            </div>
            <div className="wl-safety">
              <div className="wl-safetyitem">
                <span className="wl-safetyicon">
                  <ShieldIcon />
                </span>
                <span>
                  <b>Protected sessions</b>
                  <small>Private, dependable access</small>
                </span>
                <span className="wl-checkmark">✓</span>
              </div>
              <div className="wl-safetyitem">
                <span className="wl-safetyicon">02</span>
                <span>
                  <b>Role-aware workspace</b>
                  <small>Administrator or Editor</small>
                </span>
                <span className="wl-checkmark">✓</span>
              </div>
            </div>
            <div className="wl-sidefoot">
              <span>Workspace status</span>
              <span>
                <i /> In good order
              </span>
            </div>
            <div className="wl-watermark">CP</div>
          </aside>
        </section>
        <footer className="wl-footer">
          <span>
            © CashPlus <i>·</i> Admin Studio
          </span>
          <span>
            <span className="wl-lock">⌑</span> A private workspace <i>·</i>{" "}
            Session cookies
          </span>
        </footer>
      </main>
    </div>
  );
}
