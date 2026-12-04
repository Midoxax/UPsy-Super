import { useState } from "react";
import {
  Building2,
  TrendingUp,
  Users,
  Heart,
  Trophy,
  Target,
  FileText,
  Download,
  ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { MethodsMetricsBand } from "@/components/MethodsMetricsBand";
import { ProposalRequestModal } from "@/components/services/ProposalRequestModal";
import { useLocale } from "@/contexts/LocaleContext";
import { CONSULTING_COPY } from "./consultingCopy";

const ConsultingForOrganizations = () => {
  const [isProposalModalOpen, setIsProposalModalOpen] = useState(false);
  const { locale } = useLocale();
  const c =
    locale === "en"
      ? CONSULTING_COPY.en
      : locale === "ar"
        ? CONSULTING_COPY.ar
        : CONSULTING_COPY.fr;
  const icons = [Heart, Users, Trophy, TrendingUp];
  const valueProps = c.values.map((v, i) => ({ ...v, icon: icons[i] }));
  const programs = c.programs;
  const faqs = c.faqs;

  return (
    <main className="min-h-screen bg-background">
      {/* Hero Section */}
      <section className="hero-neural-bg py-24 md:py-32">
        <div className="container-custom">
          <div className="max-w-4xl mx-auto text-center">
            <Badge className="mb-6 bg-accent/10 text-accent border-accent/20 hover:bg-accent/20 text-lg px-6 py-2">
              {c.badge}
            </Badge>
            <h1 className="text-display mb-6">{c.title}</h1>
            <p className="text-h3 text-muted-foreground mb-8">{c.sub}</p>
            <div className="flex flex-wrap gap-4 justify-center">
              <Button
                size="lg"
                className="gap-2"
                onClick={() => setIsProposalModalOpen(true)}
              >
                <FileText className="w-5 h-5" />
                {c.requestProposal}
              </Button>
              <Button size="lg" variant="outline" className="gap-2">
                <Download className="w-5 h-5" />
                {c.downloadPdf}
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Value Grid */}
      <section className="section-spacing">
        <div className="container-custom">
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {valueProps.map((prop, index) => (
              <Card key={index} className="card-float border-accent/10">
                <CardHeader>
                  <div className="w-12 h-12 rounded-xl bg-accent/10 flex items-center justify-center mb-4 theme-halo">
                    <prop.icon
                      className="w-6 h-6 theme-accent"
                      strokeWidth={2}
                    />
                  </div>
                  <CardTitle className="text-h3">{prop.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-body text-muted-foreground">
                    {prop.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Program Modules */}
      <section className="section-spacing bg-surface/50">
        <div className="container-custom">
          <div className="text-center mb-16">
            <h2 className="text-h2 mb-4">{c.modulesTitle}</h2>
            <p className="text-body text-muted-foreground max-w-3xl mx-auto">
              {c.modulesSub}
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {programs.map((program, index) => (
              <Card key={index} className="glass-effect">
                <CardHeader>
                  <CardTitle className="text-h3 mb-2">
                    {program.title}
                  </CardTitle>
                  <CardDescription className="text-body">
                    {program.description}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div>
                    <h4 className="font-semibold text-foreground mb-3 flex items-center gap-2">
                      <Target className="w-4 h-4 theme-accent" />
                      {c.inputs}
                    </h4>
                    <ul className="space-y-2">
                      {program.inputs.map((input, i) => (
                        <li
                          key={i}
                          className="text-small text-muted-foreground flex items-start gap-2"
                        >
                          <span className="text-accent mt-1">•</span>
                          {input}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4 className="font-semibold text-foreground mb-3 flex items-center gap-2">
                      <FileText className="w-4 h-4 theme-accent" />
                      {c.deliverables}
                    </h4>
                    <ul className="space-y-2">
                      {program.deliverables.map((deliverable, i) => (
                        <li
                          key={i}
                          className="text-small text-muted-foreground flex items-start gap-2"
                        >
                          <span className="text-accent mt-1">•</span>
                          {deliverable}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4 className="font-semibold text-foreground mb-3 flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 theme-accent" />
                      {c.kpis}
                    </h4>
                    <ul className="space-y-2">
                      {program.kpis.map((kpi, i) => (
                        <li
                          key={i}
                          className="text-small text-muted-foreground flex items-start gap-2"
                        >
                          <span className="text-accent mt-1">•</span>
                          {kpi}
                        </li>
                      ))}
                    </ul>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Proof Band */}
      <section className="py-16 bg-accent/5 border-y border-accent/10">
        <div className="container-custom">
          <div className="grid md:grid-cols-2 gap-12">
            <div>
              <h3 className="text-h3 mb-6 flex items-center gap-3">
                <span className="w-2 h-2 rounded-full theme-accent theme-halo" />
                {c.methodsTitle}
              </h3>
              <div className="flex flex-wrap gap-3">
                {c.methods.map((method) => (
                  <Badge
                    key={method}
                    variant="outline"
                    className="bg-background/50 border-accent/20"
                  >
                    {method}
                  </Badge>
                ))}
              </div>
            </div>
            <div>
              <h3 className="text-h3 mb-6 flex items-center gap-3">
                <span className="w-2 h-2 rounded-full theme-accent theme-halo" />
                {c.measureTitle}
              </h3>
              <div className="flex flex-wrap gap-3">
                {c.measures.map((metric) => (
                  <Badge
                    key={metric}
                    variant="outline"
                    className="bg-background/50 border-accent/20"
                  >
                    {metric}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Methods & Metrics Band */}
      <MethodsMetricsBand />

      {/* CTA Row */}
      <section className="section-spacing">
        <div className="container-custom">
          <Card className="glass-effect border-accent/20">
            <CardContent className="p-12 text-center">
              <h2 className="text-h2 mb-4">{c.ctaTitle}</h2>
              <p className="text-body text-muted-foreground mb-8 max-w-2xl mx-auto">
                {c.ctaSub}
              </p>
              <div className="flex flex-wrap gap-4 justify-center">
                <Button
                  size="lg"
                  className="gap-2"
                  onClick={() => setIsProposalModalOpen(true)}
                >
                  <FileText className="w-5 h-5" />
                  {c.requestProposal}
                </Button>
                <Button size="lg" variant="outline" className="gap-2">
                  <Download className="w-5 h-5" />
                  {c.downloadPdf}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="section-spacing bg-surface/30">
        <div className="container-custom max-w-4xl">
          <div className="text-center mb-12">
            <h2 className="text-h2 mb-4">{c.faqTitle}</h2>
            <p className="text-body text-muted-foreground">{c.faqSub}</p>
          </div>

          <Accordion type="single" collapsible className="space-y-4">
            {faqs.map((faq, index) => (
              <AccordionItem
                key={index}
                value={`item-${index}`}
                className="glass-effect border-accent/10 rounded-2xl px-6"
              >
                <AccordionTrigger className="text-start hover:no-underline py-6">
                  <span className="text-body font-semibold text-foreground pe-4">
                    {faq.question}
                  </span>
                </AccordionTrigger>
                <AccordionContent className="text-body text-muted-foreground pb-6">
                  {faq.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      <ProposalRequestModal
        open={isProposalModalOpen}
        onOpenChange={setIsProposalModalOpen}
      />
    </main>
  );
};

export default ConsultingForOrganizations;
