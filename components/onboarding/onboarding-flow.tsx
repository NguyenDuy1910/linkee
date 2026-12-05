"use client";

import { ArrowLeft, ArrowRight } from "@gravity-ui/icons";
import { Button, Spinner } from "@heroui/react";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { finishOnboardingAction, skipOnboardingAction } from "@/app/actions/onboarding";
import { useUsernameCheck } from "@/components/auth/use-username-check";
import { BioPage } from "@/components/bio/bio-page";
import { FontPicker, TemplatePicker, withSamples } from "@/components/bio/look-pickers";
import { PageCard } from "@/components/bio/page-card";
import { resizeImage } from "@/components/bio/resize-image";
import { uploadMedia } from "@/components/publishing/upload";
import { LogoInstagram } from "@/components/icons/brand-icons";
import { Logo, notify, Row, RowInput, RowList } from "@/components/ui";
import { BIO_MAX, DISPLAY_NAME_MAX, initials } from "@/lib/bio";
import type { PageContent } from "@/lib/data/types";

/**
 * Two steps, one indicator ("Step 1 of 2"). Step 1 is the top of the page (photo, name, username, bio)
 * as label-left rows; step 2 picks a template and a font from real samples. The page card on the right
 * is the page itself. "Create my page" (or Skip for now) lands on My Page.
 */
export function OnboardingFlow({
  initialContent,
  initialUsername,
  accountName,
  igHandle,
}: {
  initialContent: PageContent;
  initialUsername: string;
  accountName: string;
  igHandle: string | null;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [content, setContent] = useState<PageContent>({ ...initialContent, displayName: initialContent.displayName || accountName });
  const [username, setUsername] = useState(initialUsername);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [skipping, startSkip] = useTransition();
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const slugRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const check = useUsernameCheck(username, (suggestion) => {
    setUsername(suggestion);
    setUsernameError(null);
    slugRef.current?.focus();
  });
  const name = content.displayName.trim() || accountName || "Your name";

  useEffect(() => {
    if (step === 1) {
      const empty = [nameRef.current, slugRef.current].find((el) => el && !el.value.trim());
      (empty ?? submitRef.current)?.focus();
    } else {
      formRef.current?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')?.focus();
    }
  }, [step]);

  const input = () => ({ displayName: content.displayName, username, bio: content.bio, avatarUrl: content.avatarUrl, theme: content.theme });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      const err = !username.trim() ? "Choose a username" : check.check && !check.check.available ? check.check.message : null;
      if (err) {
        setUsernameError(err);
        return slugRef.current?.focus();
      }
      return setStep(2);
    }
    startTransition(async () => {
      const r = await finishOnboardingAction(input());
      if (r.ok) return;
      if (r.fieldErrors?.username) {
        setUsernameError(r.fieldErrors.username);
        setStep(1);
      } else notify({ title: r.error, tone: "danger" });
    });
  };

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return void notify({ title: "Choose an image", description: "Use a JPG, PNG or WebP photo.", tone: "danger" });
    let blob: Blob;
    try {
      blob = await resizeImage(file);
    } catch {
      return void notify({ title: "Couldn't read that photo", description: "Try a different image.", tone: "danger" });
    }
    setUploading(true);
    const r = await uploadMedia(blob, "photo.jpg");
    setUploading(false);
    if (!r.ok) return void notify({ title: "Couldn't upload that photo", description: r.error, tone: "danger" });
    setContent((c) => ({ ...c, avatarUrl: r.data.url }));
  }

  const head = (title: string, sub: string) => (
    <div>
      <span className="lk-eyebrow">Step {step} of 2</span>
      <h1 className="lk-h1 lk-onb__title">{title}</h1>
      <p className="lk-sub">{sub}</p>
    </div>
  );

  return (
    <div className="lk-onb">
      <main id="main" className="lk-onb__main">
        <div className="lk-onb__top">
          <Logo href="/" />
          <Button variant="ghost" size="sm" isPending={skipping} onPress={() => startSkip(() => skipOnboardingAction(input()))}>
            Skip for now
          </Button>
        </div>
        <form ref={formRef} className="lk-onb__form" noValidate onSubmit={onSubmit} data-step={step}>
          {step === 1 ? (
            <>
              {head("Your profile", "The top of your page. You can change it anytime.")}
              {igHandle ? (
                <p className="lk-onb__from">
                  <span className="lk-onb__from-mark lk-net-ig" aria-hidden="true">
                    <LogoInstagram />
                  </span>
                  <span>
                    Filled in from Instagram <b>@{igHandle}</b>
                  </span>
                </p>
              ) : null}
              <RowList>
                <Row label="Photo">
                  <span className="lk-onb__photo">
                    <span className="lk-onb__avatar">
                      {/* eslint-disable-next-line @next/next/no-img-element -- uploaded /media/ paths and Instagram photos */}
                      {content.avatarUrl ? <img src={content.avatarUrl} alt="" /> : <span aria-hidden="true">{initials(content.displayName || "You")}</span>}
                    </span>
                    <button type="button" className="lk-textlink" disabled={uploading} onClick={() => fileRef.current?.click()}>
                      {uploading ? "Uploading…" : content.avatarUrl ? "Change photo" : "Add photo"}
                    </button>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => {
                        void onPhoto(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </span>
                </Row>
                <Row label="Name" htmlFor="ob-name">
                  <RowInput
                    id="ob-name"
                    value={content.displayName}
                    onChange={(v) => setContent((c) => ({ ...c, displayName: v }))}
                    placeholder="Your name"
                    maxLength={DISPLAY_NAME_MAX}
                    autoComplete="name"
                    inputRef={nameRef}
                  />
                </Row>
                <Row label="Username" htmlFor="ob-slug" error={usernameError ?? check.error}>
                  <RowInput
                    id="ob-slug"
                    value={username}
                    onChange={(v) => {
                      setUsername(v.toLowerCase().replace(/\s/g, ""));
                      setUsernameError(null);
                    }}
                    prefix="linkee.bio/"
                    placeholder="yourname"
                    autoComplete="username"
                    invalid={Boolean(usernameError ?? check.error)}
                    inputRef={slugRef}
                  />
                  {!usernameError && check.ok ? <div className="lk-field__meta">{check.ok}</div> : null}
                </Row>
                <Row label="Bio" htmlFor="ob-bio">
                  <RowInput id="ob-bio" value={content.bio} onChange={(v) => setContent((c) => ({ ...c, bio: v }))} placeholder="A line about you" multiline maxLength={BIO_MAX} />
                </Row>
              </RowList>
            </>
          ) : (
            <>
              {head("Design", "Pick a template and a font. You can change them anytime on My Page.")}
              <section className="lk-onb__group" aria-labelledby="ob-tpl">
                <h2 className="lk-onb__label" id="ob-tpl">
                  Template
                </h2>
                <TemplatePicker theme={content.theme} content={content} name={name} onChange={(theme) => setContent((c) => ({ ...c, theme }))} />
              </section>
              <section className="lk-onb__group" aria-labelledby="ob-font">
                <h2 className="lk-onb__label" id="ob-font">
                  Font
                </h2>
                <FontPicker theme={content.theme} content={content} name={name} onChange={(theme) => setContent((c) => ({ ...c, theme }))} />
              </section>
            </>
          )}
          <div className="lk-onb__actions">
            {step > 1 ? (
              <Button variant="ghost" onPress={() => setStep(1)}>
                <ArrowLeft aria-hidden />
                Back
              </Button>
            ) : null}
            <span className="lk-grow" />
            <Button ref={submitRef} type="submit" variant="primary" size="lg" isPending={pending} isDisabled={uploading}>
              {pending ? (
                <>
                  <Spinner size="sm" color="current" />
                  Creating your page…
                </>
              ) : step === 2 ? (
                "Create my page"
              ) : (
                <>
                  Continue
                  <ArrowRight aria-hidden />
                </>
              )}
            </Button>
          </div>
        </form>
      </main>
      <aside className="lk-onb__aside" aria-label="Live preview">
        <PageCard>
          <BioPage page={withSamples({ ...content, displayName: name })} mode="preview" />
        </PageCard>
      </aside>
    </div>
  );
}
