# LSSPM member journey: first real run on production

One person goes through the whole journey on upsy.ma, end to end, before the
League announces it to members. Every piece is tested on its own; this checks
that they work together for a real person.

**Who:** one member (a psychologist account) and one bureau member with the
League role. Ideally the member is a real first member (for example the
president's own membership), because:

- member numbers and receipt numbers are sequential (`REC-COT-2026-00001`):
  a test payment would take number 1 and leave a voided receipt;
- a membership approved from 1 October covers this year and the next, so a
  payment made in December 2026 is valid until 31 December 2027.

**Note for each problem:** the step number, the screen, a screenshot, the time,
and the device / browser. Anything slow, confusing or in the wrong language
counts, not only errors.

## A. Member: account and membership request

1. On upsy.ma, sign up or sign in. Try **both** email and **Google** (Google
   sign-in failed on 8 December while the database was read-only).
2. Open the specialist dashboard, tab **Overview**, card **Adhésion LSSPM**.
3. Choose the category (practising psychologist: 900 MAD), add the photo,
   click **Demander l'adhésion**.
   - Expected: "Adhésion en attente de paiement" with the CIH Bank details,
     RIB and IBAN.
4. Pay by transfer, then fill in **Mode de paiement**, **Montant**,
   **Référence**, attach the proof (PDF or photo, 5 MB max.) and click
   **Envoyer le justificatif**.
   - Expected: "Justificatif envoyé. La Ligue le vérifie."
   - Note whether an email arrives, and how long it takes.

## B. Bureau: validate the payment

5. Sign in with the bureau account, open `/league`, **Adhésions** →
   **À vérifier**.
6. Open the proof and check that the amount, reference and name match. Click
   **Valider le paiement**.
   - Expected: "Paiement validé, adhésion activée."

## C. Member: card and documents

7. Back on the member's dashboard (refresh the page).
   - Expected: member number, "Valable jusqu'au 31/12/2027", the card with photo and
     QR code.
8. Download the **card**, the **attestation** and the **receipt** (PDF).
   Check the name, number, amount and the League's phone
   (+212 774 351 194).
9. Scan the card's QR code with a phone.
   - Expected: the public page says the card is genuine and valid.
10. Check the public profile and the search results: the LSSPM badge shows.

## D. Member: commitments and legalised copies

11. Card **Ma participation à la Ligue** → **Documents et engagements**. For
    the règlement intérieur, the déclaration sur l'honneur and the charte
    éthique: **Lire**, type the full name, **J'ai lu et j'accepte**.
12. For the règlement and the déclaration: click **Formulaire à imprimer
    (PDF)**, print, fill in, sign with "Lu et approuvé", have the signature
    legalised at the commune.
13. Scan or photograph the legalised page and upload it in the same card.
    - Expected: status "Copie légalisée en vérification".

## E. Bureau: check the legalised copies

14. `/league` → **Copies légalisées à vérifier**. Open the first copy.
15. **Refuse** it once on purpose, with a reason (at least 5 characters).
    - Expected on the member side: the status "Copie refusée", the reason,
      and the upload field is back. Re-upload.
16. Validate both copies.
    - Expected on the member side: "Copie légalisée validée".

## F. Arabic and phone

17. Switch the site to Arabic and go through steps 2, 7, 11 and 12 again:
    text in Arabic, right-to-left layout, the Arabic form downloads.
18. Do steps 3, 4, 9 and 13 on a phone (photo upload, QR scan, file upload).

## G. After the run

19. Send the notes to Claude Code (or the developer): each problem gets fixed
    before the announcement to members.
20. Then send the announcement email from the campaign desk (proposal →
    approval).
