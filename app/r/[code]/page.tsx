import Remote from "./Remote";

export const metadata = { title: "City map remote" };

export default async function RemotePage(props: { params: Promise<{ code: string }> }) {
  const params = await props.params;
  return <Remote code={String(params.code).slice(0, 12)} />;
}
