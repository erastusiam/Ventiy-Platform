/* Privacy policy and terms of use. Open to everyone, signed in or not.
   Written to match what the app actually stores and does; review with a lawyer before launch. */
import { Link } from "react-router-dom";
import { Band } from "../components/Band";

const UPDATED = "9 December 2026";
const CONTACT = "info@ventiysolutions.org";

export function Privacy() {
  return (
    <section className="place place-sanctuary legal">
      <Band place="sanctuary" kicker="Privacy policy">
        <h1>Your feelings are yours. So is your data.</h1>
        <p className="lead">How Ventiy Solutions collects, uses and protects your information. Last updated {UPDATED}.</p>
      </Band>
      <main className="wrap legal-main">
        <h2>Who we are</h2>
        <p>
          Ventiy is an emotional wellbeing platform run by Ventiy Solutions in Kenya. We process personal data in line with the Kenya Data Protection Act, 2019. For any privacy question or request, write to <a href={"mailto:" + CONTACT}>{CONTACT}</a>.
        </p>

        <h2>What we collect</h2>
        <ul>
          <li>
            <b>Your account.</b> Your email address, or the name and email Google shares when you sign in with Google. This is kept private: the community never sees it. Only a small, authorised Ventiy team can see it, for safety and support.
          </li>
          <li>
            <b>Your Ventiy name.</b> The pseudonym you choose. This is the only name other people see.
          </li>
          <li>
            <b>What you share in the community.</b> Vents, replies, reactions, messages in live rooms and one-to-one chats, and circles you start. These are shown under your Ventiy name.
          </li>
          <li>
            <b>Private things.</b> Your mood journal, colour journey and booking requests. Only you can see your journal. Booking requests are seen by you and the team that arranges sessions.
          </li>
          <li>
            <b>Presence.</b> While you use Talk live we record that your Ventiy name is online and which room you are in, so others can see the community is active.
          </li>
          <li>
            <b>Reports.</b> If someone reports a message, or uses "Refer them to Ventiy", we keep the message and the reason so the team can help.
          </li>
        </ul>

        <h2>Voice</h2>
        <p>Voice Vent and Circle calls travel directly between the people in the call. Ventiy does not record or store calls. We only store the short technical messages needed to connect the call.</p>

        <h2>AI reflections</h2>
        <p>
          When you post a vent or use AI insights, the text is sent to our AI provider, Anthropic, to write a short reflection and to check for signs that you may need urgent support. It is not used to identify you, and we do not send your email or real name with it.
        </p>

        <h2>Why we use it</h2>
        <ul>
          <li>To run Ventiy: sign you in, show your posts and connect you with others.</li>
          <li>To keep people safe: moderate the community, respond to reports, and show crisis resources when someone may be at risk.</li>
          <li>To improve Ventiy, using totals and trends rather than individual posts.</li>
        </ul>
        <p>We do not sell your data, and we do not use it for advertising.</p>

        <h2>Where it is stored</h2>
        <p>Ventiy runs on Google Firebase and Vercel, so your data may be stored on servers outside Kenya. These providers protect data with encryption and access controls, and we only use them to run the service.</p>

        <h2>How long we keep it</h2>
        <p>We keep your account and content while your account is open. You can delete your own vents at any time. When you ask us to delete your account, we delete your account and personal content within 30 days, except where the law requires us to keep something, or a report is still being handled.</p>

        <h2>Your rights</h2>
        <p>
          You can ask to see, correct, download or delete your personal data, or object to how we use it, by writing to <a href={"mailto:" + CONTACT}>{CONTACT}</a>. You can also complain to the Office of the Data Protection Commissioner in Kenya.
        </p>

        <h2>Age</h2>
        <p>Ventiy is for people aged 18 and over.</p>

        <h2>In an emergency</h2>
        <p>Ventiy is peer support, not an emergency service. If you or someone else is in danger, call 999 or 112, Kenya Red Cross on 1199, or Befrienders Kenya on +254 722 178 177.</p>

        <h2>Changes</h2>
        <p>If we change this policy, we will update the date above and, for important changes, tell you in the app.</p>
        <p className="legal-also">
          See also our <Link to="/terms">terms of use</Link>.
        </p>
      </main>
    </section>
  );
}

export function Terms() {
  return (
    <section className="place place-sanctuary legal">
      <Band place="sanctuary" kicker="Terms of use">
        <h1>A kind place, kept kind together.</h1>
        <p className="lead">The rules for using Ventiy. Last updated {UPDATED}.</p>
      </Band>
      <main className="wrap legal-main">
        <h2>Using Ventiy</h2>
        <p>By creating an account you agree to these terms and to our <Link to="/privacy">privacy policy</Link>. You must be 18 or older. Keep your sign-in details safe; you are responsible for what is posted from your account.</p>

        <h2>Not a medical or emergency service</h2>
        <p>
          Ventiy offers peer support, AI reflections and access to therapists. Peer support and AI reflections are not medical advice, diagnosis or treatment. If you or someone else is in danger, call 999 or 112, Kenya Red Cross on 1199, or Befrienders Kenya on +254 722 178 177.
        </p>

        <h2>Community rules</h2>
        <ul>
          <li>Be kind. Listen first, and don't judge, mock or preach.</li>
          <li>Stay anonymous. Don't share names, phone numbers, links, locations or anything that identifies you or someone else.</li>
          <li>No harassment, hate, threats, sexual content, spam or selling.</li>
          <li>Don't encourage anyone to harm themselves or others.</li>
          <li>Circles you start must follow these rules too.</li>
        </ul>
        <p>We may remove content, close circles, or suspend accounts that break these rules, and we may contact emergency services if we believe someone's life is at risk.</p>

        <h2>Your content</h2>
        <p>What you post stays yours. You allow Ventiy to show it on the platform under your Ventiy name. You can delete your vents at any time.</p>

        <h2>Therapy sessions</h2>
        <p>Sessions are provided by the therapist named on the listing. Prices, times and cancellation terms are confirmed with you before a session is booked.</p>

        <h2>Changes and availability</h2>
        <p>We are improving Ventiy all the time, so features may change. We may update these terms and will update the date above when we do.</p>

        <h2>Contact</h2>
        <p>
          Questions? Write to <a href={"mailto:" + CONTACT}>{CONTACT}</a>.
        </p>
      </main>
    </section>
  );
}
