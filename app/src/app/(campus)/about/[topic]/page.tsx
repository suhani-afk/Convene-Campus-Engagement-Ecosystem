import { notFound } from "next/navigation";
import { PageHeading } from "@/components/ui";
const content: Record<
  string,
  {
    title: string;
    text: string;
  }
> = {
  privacy: {
    title: "Your campus. Your privacy.",
    text: "Convene stores the profile information you provide, your event registrations, tickets, attendance and notification preferences. Your tickets and registration history are private to your account. Authorized organization staff can access participant records for their events. Platform administrators can review account status and audit activity.",
  },
  terms: {
    title: "A thoughtful campus community.",
    text: "Use Convene respectfully. Register only for events you intend to attend, keep your ticket credentials private, and cancel in advance if your plans change. Follow the event host’s eligibility requirements and campus rules.\n\nOrganizers are responsible for accurate descriptions, safe venues and timely updates. Free general admission is the supported ticket type. No payments are collected.",
  },
  help: {
    title: "A little help goes a long way.",
    text: "Discover events using the Explore tab. Search by name or filter by category, college, organization and date. Create an account to register. Your tickets are available under My Events, where you can print a ticket, download its QR code or add an event to your calendar.\n\nTo organize an event, request an organization from the Organizer Workspace in your account menu. A platform administrator must approve it before publication. Organization owners can add existing authenticated accounts to their team.\n\nFor help with your password, account or access, contact your campus platform operator.",
  },
};
export default async function About({
  params,
}: {
  params: Promise<{
    topic: string;
  }>;
}) {
  const { topic } = await params;
  const item = content[topic];
  if (!item) notFound();
  return (
    <div className="centered">
      <PageHeading title={item.title} />
      <section className="panel">
        <p className="prose">{item.text}</p>
      </section>
    </div>
  );
}
