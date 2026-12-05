import { useState, useEffect } from "react";
import { AddressAutocomplete } from "@/components/AddressAutocomplete";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import {
  usePsychologistProfile,
  useUpdateProfile,
} from "@/hooks/usePsychologistDashboard";
import { useSpecialties, useLanguages } from "@/hooks/usePsychologists";
import { Loader2, Save } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useLocale } from "@/contexts/LocaleContext";
import { ShareBookingLinkCard } from "@/components/dashboard/ShareBookingLinkCard";
import { PhotoUploader } from "@/components/dashboard/PhotoUploader";

const en = {
  title: "Profile information",
  subtitle: "Update your professional profile details",
  fullName: "Full name *",
  city: "City",
  cityPh: "e.g. Casablanca",
  photo: "Profile photo",
  bio: "Bio",
  bioPh:
    "Tell clients about your experience, approach and expertise (at least 80 characters to publish)...",
  specialties: "Specialties",
  languages: "Languages",
  selected: (n: number) => `${n} selected`,
  sessions: "Session options",
  online: "Offer online sessions",
  inPerson: "Offer in-person sessions",
  office: "Office address",
  officePh: "Start typing and pick your address",
  pinned:
    "Your office is pinned on the map and clients near you see their distance.",
  notPinned:
    "Pick an address from the suggestions to appear at your exact location on the map. Until then you show at your city's centre.",
  publish: "Publish profile (make visible in directory)",
  saving: "Saving...",
  save: "Save profile",
  updated: "Profile updated",
  updatedDesc: "Your profile has been saved.",
  failed: "Update failed",
  failedDesc: "Failed to update profile",
};
type Copy = typeof en;

const fr: Copy = {
  title: "Informations du profil",
  subtitle: "Mettez à jour votre profil professionnel",
  fullName: "Nom complet *",
  city: "Ville",
  cityPh: "ex. Casablanca",
  photo: "Photo de profil",
  bio: "Présentation",
  bioPh:
    "Présentez votre expérience, votre approche et vos domaines d'expertise (80 caractères minimum pour publier)...",
  specialties: "Spécialités",
  languages: "Langues",
  selected: (n) => `${n} sélectionnée${n > 1 ? "s" : ""}`,
  sessions: "Modalités de séance",
  online: "Proposer des séances en ligne",
  inPerson: "Proposer des séances en cabinet",
  office: "Adresse du cabinet",
  officePh: "Commencez à taper puis choisissez votre adresse",
  pinned:
    "Votre cabinet est placé sur la carte : les clients proches voient leur distance.",
  notPinned:
    "Choisissez une adresse dans les suggestions pour apparaître à votre emplacement exact sur la carte. En attendant, vous apparaissez au centre de votre ville.",
  publish: "Publier le profil (visible dans l'annuaire)",
  saving: "Enregistrement...",
  save: "Enregistrer le profil",
  updated: "Profil mis à jour",
  updatedDesc: "Votre profil a été enregistré.",
  failed: "Échec de la mise à jour",
  failedDesc: "Impossible de mettre à jour le profil",
};

const ar: Copy = {
  title: "معلومات الملف الشخصي",
  subtitle: "حدّث معلومات ملفك المهني",
  fullName: "الاسم الكامل *",
  city: "المدينة",
  cityPh: "مثلاً: الدار البيضاء",
  photo: "صورة الملف",
  bio: "نبذة تعريفية",
  bioPh:
    "عرّف العملاء بخبرتك ومقاربتك ومجالات اختصاصك (80 حرفاً على الأقل للنشر)...",
  specialties: "التخصصات",
  languages: "اللغات",
  selected: (n) => `${n} مختارة`,
  sessions: "طرق الجلسات",
  online: "أقدّم جلسات عن بُعد",
  inPerson: "أقدّم جلسات حضورية",
  office: "عنوان العيادة",
  officePh: "ابدأ الكتابة ثم اختر عنوانك",
  pinned: "عيادتك محددة على الخريطة، ويرى العملاء القريبون المسافة إليها.",
  notPinned:
    "اختر عنواناً من الاقتراحات لتظهر في موقعك الدقيق على الخريطة. إلى ذلك الحين تظهر في وسط مدينتك.",
  publish: "نشر الملف (الظهور في الدليل)",
  saving: "جارٍ الحفظ...",
  save: "حفظ الملف",
  updated: "تم تحديث الملف",
  updatedDesc: "تم حفظ ملفك.",
  failed: "تعذّر التحديث",
  failedDesc: "تعذّر تحديث الملف",
};

/** Checkbox list that shows every option: no nested scroll box on phones. */
function ChoiceList({
  legend,
  count,
  idPrefix,
  options,
  selected,
  onChange,
}: {
  legend: string;
  count: string;
  idPrefix: string;
  options: { id: string; name: string }[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  return (
    <fieldset className="space-y-3">
      <legend className="flex w-full items-baseline justify-between gap-2 text-sm font-medium">
        <span>{legend}</span>
        <span className="text-xs font-normal text-muted-foreground">
          {count}
        </span>
      </legend>
      <div className="grid grid-cols-1 gap-2 rounded-lg bg-background p-3 sm:grid-cols-2 lg:grid-cols-3">
        {options.map((o) => (
          <label
            key={o.id}
            htmlFor={`${idPrefix}-${o.id}`}
            className="flex min-h-10 cursor-pointer items-center gap-2 rounded-md px-2 text-sm hover:bg-muted"
          >
            <Checkbox
              id={`${idPrefix}-${o.id}`}
              checked={selected.includes(o.id)}
              onCheckedChange={(checked) =>
                onChange(
                  checked
                    ? [...selected, o.id]
                    : selected.filter((id) => id !== o.id),
                )
              }
            />
            {o.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export const ProfileTab = () => {
  const { toast } = useToast();
  const { user } = useAuth();
  const { locale } = useLocale();
  const c = locale === "en" ? en : locale === "ar" ? ar : fr;
  const { data: profile, isLoading } = usePsychologistProfile();
  const { data: allSpecialties = [] } = useSpecialties();
  const { data: allLanguages = [] } = useLanguages();
  const updateProfile = useUpdateProfile();

  const [formData, setFormData] = useState({
    full_name: "",
    bio: "",
    city: "",
    photo_url: "",
    offers_online: false,
    offers_in_person: false,
    is_published: false,
    office_address: "",
    office_lat: null as number | null,
    office_lng: null as number | null,
  });

  const [selectedSpecialties, setSelectedSpecialties] = useState<string[]>([]);
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);

  // Sync form data with profile when it loads
  useEffect(() => {
    if (profile) {
      setFormData({
        full_name: profile.full_name || "",
        bio: profile.bio || "",
        city: profile.city || "",
        photo_url: profile.photo_url || "",
        offers_online: profile.offers_online || false,
        offers_in_person: profile.offers_in_person || false,
        is_published: profile.is_published || false,
        office_address: profile.office_address || "",
        office_lat: profile.office_lat ?? null,
        office_lng: profile.office_lng ?? null,
      });
      setSelectedSpecialties(profile.specialties?.map((s: any) => s.id) || []);
      setSelectedLanguages(profile.languages?.map((l: any) => l.id) || []);
    }
  }, [profile]);

  // Replace one link table's rows; any error stops the save and is shown.
  const replaceLinks = async (
    table: "psychologist_specialties" | "psychologist_languages",
    column: "specialty_id" | "language_id",
    ids: string[],
  ) => {
    const del = await supabase
      .from(table)
      .delete()
      .eq("psychologist_id", user!.id);
    if (del.error) throw del.error;
    if (ids.length === 0) return;
    const ins = await supabase
      .from(table)
      .insert(
        ids.map((id) => ({ psychologist_id: user!.id, [column]: id })) as any,
      );
    if (ins.error) throw ins.error;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      await updateProfile.mutateAsync(formData);
      if (user) {
        await replaceLinks(
          "psychologist_specialties",
          "specialty_id",
          selectedSpecialties,
        );
        await replaceLinks(
          "psychologist_languages",
          "language_id",
          selectedLanguages,
        );
      }
      toast({ title: c.updated, description: c.updatedDesc });
    } catch (error) {
      toast({
        title: c.failed,
        // PostgREST errors are plain objects; the publish check's message
        // ("Before publishing, add: …") must reach the specialist.
        description:
          (error as { message?: string } | null)?.message ?? c.failedDesc,
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <Card className="bg-surface border-border">
        <CardContent className="py-12 flex justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-surface border-border">
      <CardHeader>
        <CardTitle>{c.title}</CardTitle>
        <CardDescription>{c.subtitle}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="mb-6">
          <ShareBookingLinkCard
            slug={(profile as any)?.slug}
            isPublished={(profile as any)?.is_published}
          />
        </div>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="full_name">{c.fullName}</Label>
              <Input
                id="full_name"
                required
                value={formData.full_name}
                onChange={(e) =>
                  setFormData({ ...formData, full_name: e.target.value })
                }
                className="bg-background"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="city">{c.city}</Label>
              <Input
                id="city"
                value={formData.city}
                onChange={(e) =>
                  setFormData({ ...formData, city: e.target.value })
                }
                placeholder={c.cityPh}
                className="bg-background"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>{c.photo}</Label>
            <PhotoUploader
              value={formData.photo_url}
              onChange={(url) =>
                setFormData({ ...formData, photo_url: url ?? "" })
              }
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="bio">{c.bio}</Label>
            <Textarea
              id="bio"
              value={formData.bio}
              onChange={(e) =>
                setFormData({ ...formData, bio: e.target.value })
              }
              placeholder={c.bioPh}
              className="bg-background min-h-[150px]"
            />
          </div>

          <ChoiceList
            legend={c.specialties}
            count={c.selected(selectedSpecialties.length)}
            idPrefix="specialty"
            options={allSpecialties}
            selected={selectedSpecialties}
            onChange={setSelectedSpecialties}
          />

          <ChoiceList
            legend={c.languages}
            count={c.selected(selectedLanguages.length)}
            idPrefix="language"
            options={allLanguages}
            selected={selectedLanguages}
            onChange={setSelectedLanguages}
          />

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">{c.sessions}</legend>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="offers_online"
                  checked={formData.offers_online}
                  onCheckedChange={(checked) =>
                    setFormData({
                      ...formData,
                      offers_online: checked as boolean,
                    })
                  }
                />
                <label
                  htmlFor="offers_online"
                  className="text-sm cursor-pointer"
                >
                  {c.online}
                </label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="offers_in_person"
                  checked={formData.offers_in_person}
                  onCheckedChange={(checked) =>
                    setFormData({
                      ...formData,
                      offers_in_person: checked as boolean,
                    })
                  }
                />
                <label
                  htmlFor="offers_in_person"
                  className="text-sm cursor-pointer"
                >
                  {c.inPerson}
                </label>
              </div>
            </div>
          </fieldset>

          {formData.offers_in_person && (
            <div className="space-y-2">
              <Label htmlFor="office_address">{c.office}</Label>
              <AddressAutocomplete
                id="office_address"
                value={formData.office_address}
                onChange={(v) =>
                  // Typing without picking a suggestion drops the old pin.
                  setFormData((f) => ({
                    ...f,
                    office_address: v,
                    office_lat: null,
                    office_lng: null,
                  }))
                }
                onSelect={({ address, lat, lng }) =>
                  setFormData((f) => ({
                    ...f,
                    office_address: address,
                    office_lat: lat,
                    office_lng: lng,
                  }))
                }
                placeholder={c.officePh}
              />
              <p className="text-xs text-muted-foreground">
                {formData.office_lat != null ? c.pinned : c.notPinned}
              </p>
            </div>
          )}

          <div className="flex items-center gap-2 p-4 bg-primary/10 rounded-lg">
            <Checkbox
              id="is_published"
              checked={formData.is_published}
              onCheckedChange={(checked) =>
                setFormData({ ...formData, is_published: checked as boolean })
              }
            />
            <label
              htmlFor="is_published"
              className="text-sm cursor-pointer font-medium"
            >
              {c.publish}
            </label>
          </div>

          <Button
            type="submit"
            variant="primary"
            disabled={updateProfile.isPending}
          >
            {updateProfile.isPending ? (
              <>
                <Loader2 className="me-2 h-4 w-4 animate-spin" />
                {c.saving}
              </>
            ) : (
              <>
                <Save className="me-2 h-4 w-4" />
                {c.save}
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
};
