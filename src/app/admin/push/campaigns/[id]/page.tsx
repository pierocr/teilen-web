import { PushMarketingClient } from "../../push-marketing-client";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <PushMarketingClient initial="campaigns" campaignId={(await params).id} />
  );
}
