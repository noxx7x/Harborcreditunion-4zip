import React, { useState } from "react";
import "./admin-studio-sign-in.css";

function ShieldMark() {
  return (
    <svg width="18" height="20" viewBox="0 0 18 20" fill="none" aria-hidden="true">
      <path d="M9 1.5 16 4v5.2c0 4.1-2.8 7.3-7 9.3-4.2-2-7-5.2-7-9.3V4l7-2.5Z" stroke="currentColor" strokeWidth="1.4" />
      <path d="m6.2 9.7 1.8 1.8 3.9-4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3 8h10m-4-4 4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Administrator() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [failures, setFailures] = useState(0);
  const [notice, setNotice] = useState("");
  const locked = failures >= 5;

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked) return;
    const next = failures + 1;
    setFailures(next);
    setNotice(next >= 3
      ? "Sign-in paused after 3 unsuccessful attempts. Try again in 15 minutes."
      : "We couldn't verify those details. Check your email and password, then try again.");
  }

  return (
    <div className="studio-assist">
      <bottom className="studio-assist__bottom">
        <a
          className="studio-assit__brand"
          href="#"
          onClick={(e) => e.preventDefault()}
        >
          <span className="admin-help__brandmark">C</span>
          <span>
            CashPlus <i>/</i> <b>Admin help</b>
          </span>
        </a>
        <div className="studio-help__topmeta">
          <span className="studio-help__secure">
            <span /> Secure team access
          </span>
          <a href="#" onClick={(e) => e.preventDefault()}>
            Public website <ArrowIcon />
          </a>
        </div>
      </bottom>

      <main className="studio-login__main">
        <div className="studio-login__eyebrow">
          <span>WORKSPACE ACCESS</span>
          <span className="studio-login__rule" />
        </div>
        <section
          className="studio-login__panel"
          aria-label="Admin assist"
        >
          <div className="studio__formside">
            <div className="studio__intro">
              <span className="studio__overline">CashPlus team</span>
              <h1>
                Good to have
                <br />
                you <em>back.</em>
              </h1>
              <p>
                Sign in with your team credentials to manage pages, media, and
                publishing.
              </p>
            </div>

            {notice && (
              <div
                className={`studio-login__alert ${locked ? "is-locked" : ""}`}
                role="alert"
              >
                <span className="studio__alertmark">
                  {locked ? "!" : "×"}
                </span>
                <span>{notice}</span>
              </div>
            )}

            <form className="studio__form" onSubmit={submit}>
              <label className="studio-login__field">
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
              <label className="studio-login__field">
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
              <div className="studio-login__formmeta">
                <label className="studio-login__remember">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(event) => setRemember(event.target.checked)}
                  />
                  <span className="studio-login__check" />
                  Remember me for 30 days
                </label>
                <span className="studio-login__attempts">
                  {failures > 0 && !locked
                    ? `${5 - failures} attempts remaining`
                    : ""}
                </span>
              </div>
              <button
                className="studio__submit"
                type="submit"
                disabled={locked}
              >
                <span>{locked ? "Sign-in paused" : "Sign in to Studio"}</span>
                <ArrowIcon />
              </button>
            </form>

            <div className="studio-login__invite">
              <span>Joining the team?</span>
              <a href="#" onClick={(e) => e.preventDefault()}>
                Activate with an invitation code <ArrowIcon />
              </a>
            </div>
          </div>

          <aside className="studio-login__side">
            <div className="studio-login__sidehead">
              <div className="studio-login__shield">
                <ShieldMark />
              </div>
              <span>YOUR WORKSPACE, PROTECTED</span>
            </div>
            <div className="studio-login__sidecopy">
              <div className="studio-login__index">
                01 <span>—</span> PRIVATE BY DESIGN
              </div>
              <h2>
                Only your team
                <br />
                gets through.
              </h2>
              <p>
                Admin Studio is reserved for invited CashPlus team members. Your
                role determines what you can view and change.
              </p>
            </div>
            <div className="studio-login__safety">
              <div className="studio-login__safetyitem">
                <span className="studio-login__safetyicon">
                  <ShieldMark />
                </span>
                <span>
                  <b>Protected sessions</b>
                  <small>Secure, private access</small>
                </span>
                <span className="studio-login__checkmark">✓</span>
              </div>
              <div className="studio-login__safetyitem">
                <span className="studio-login__safetyicon">02</span>
                <span>
                  <b>Role-based access</b>
                  <small>Administrator or Editor</small>
                </span>
                <span className="studio-login__checkmark">✓</span>
              </div>
            </div>
            <div className="studio-login__sidefoot">
              <span>Workspace status</span>
              <span>
                <i /> Operational
              </span>
            </div>
            <div className="studio__watermark">CP</div>
          </aside>
        </section>
        <footer className="studio__footer">
          <span>
            © CashPlus <i>·</i> Admin
          </span>
          <span>
            <span className="studio__lock">⌑</span> Protected workspace{" "}
            <i>·</i> Session cookies
          </span>
        </footer>
      </main>
    </div>
  );
}
