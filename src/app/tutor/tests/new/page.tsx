import { Card, CardBody, PageHeader } from "@/components/ui";
import { TestForm } from "@/components/test-builder/test-form";

export default function NewTestPage() {
  return (
    <>
      <PageHeader title="New test" subtitle="Start with the basics. You'll add sections and questions next." />
      <Card className="max-w-3xl">
        <CardBody>
          <TestForm />
        </CardBody>
      </Card>
    </>
  );
}
