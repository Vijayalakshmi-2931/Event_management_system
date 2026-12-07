# EventSphere Milestone 2 Demonstration Guide

## Launch

1. Open the `eventsphere_dashboard` folder in Visual Studio Code.
2. Open `index.html` with the Live Server extension.
3. Use the same browser profile and Live Server origin throughout the demo. The app saves data in that origin's localStorage.
4. Do not clear browser site data during the demo. Existing records are preserved; note the starting counts before adding the demo records.

The QR library is loaded from a CDN, so allow internet access for the QR images to render. This demo uses manual ticket ID entry; camera-based QR scanning is not available.

## Fictional sample data

Use a fresh run suffix such as `RUN42` and change it if these sample records already exist.

**Attendee to check in**

- Full Name: Jordan Demo
- Email: `jordan.demo+RUN42@example.test`
- Phone: `555-010-2001`
- Event: TechFest 2026 (or another existing event)
- Category: General
- Registration Date: today
- Additional Notes: Milestone 2 demonstration record

**Attendee to cancel**

- Full Name: Casey Sample
- Email: `casey.sample+RUN42@example.test`
- Phone: `555-010-2002`
- Event: the same existing event
- Category: Guest
- Registration Date: today
- Additional Notes: Cancellation demonstration record

**Vendor**

- Company Name: Bluebird Demo Sound
- Contact Person: Taylor Sample
- Email: `taylor.sample+RUN42@example.test`
- Phone: `555-010-3001`
- Service Category: Sound Systems
- Contract Status: Pending
- Contract dates: leave blank, or enter a valid ordered range
- Additional Notes: Fictional demonstration vendor

These are fictional examples. They are not preloaded attendee or vendor records.

## Recommended demonstration order

1. **Confirm an event exists.** Open Events. The project initializes sample events when no event store exists, including TechFest 2026. If the list is empty, create one event using an existing venue before continuing.
   - Expected: The event appears in the Events table and in the attendee and vendor-assignment event dropdowns.

2. **Register the first attendee.** Select **Attendees** in the sidebar. Fill **Full Name**, **Email Address**, **Phone Number**, **Event Selection**, **Attendee Category**, **Registration Date**, and optional **Additional Notes** with the “Attendee to check in” details above. Click **Register Attendee**.
   - Expected: A success message appears; the attendee row displays a registration ID and Active status; a digital ticket is generated for the selected event.

3. **Demonstrate duplicate prevention.** Re-enter the same **Email Address** and **Event Selection** and click **Register Attendee** again (the other fields may be changed).
   - Expected: A duplicate-registration message appears and no second attendee or ticket is added. If desired, select another event and demonstrate that the same email is allowed there.

4. **Show the ticket and QR code.** Select **Digital Tickets** in the sidebar.
   - Expected: The ticket shows the matching attendee, event, category, registration ID, and unique ticket ID. The QR code represents that ticket ID only.

5. **Verify the ticket.** Copy the ticket ID and select **Ticket Verification** in the sidebar. Enter the ID in **Ticket ID** and click **Verify Ticket**. Then enter a made-up ID such as `EVT0000` and click **Verify Ticket** again. **Clear** resets the verification form.
   - Expected: The saved ticket is accepted with attendee details; the unknown ID is rejected without exposing attendee details.

6. **Check in the attendee.** Select **Attendance** in the sidebar, enter the valid ID in **Ticket ID**, and click **Check In**.
   - Expected: A single Present record appears with ticket ID, attendee, event, date, and time; the checked-in count and attendance percentage update.

7. **Demonstrate duplicate check-in prevention.** Keep the same value in **Ticket ID** and click **Check In** again.
   - Expected: The app reports that the attendee has already checked in; the attendance table does not gain another row.

8. **Cancel the second attendee.** Select **Attendees**. Fill the same named fields with the “Attendee to cancel” details and click **Register Attendee**. In its row, click the ban icon whose accessible label is **Cancel registration**, then confirm in the browser dialog.
   - Expected: The attendee row remains with Cancelled status; registration and ticket history remain available. The registration cannot be cancelled twice.

9. **Show cancelled-ticket rejection and statistics.** Copy the cancelled attendee's ticket ID. Select **Ticket Verification**, enter it in **Ticket ID**, and click **Verify Ticket**. Select **Attendance**, enter it in **Ticket ID**, and click **Check In**.
   - Expected: Verification and check-in both reject it; no attendance row is created. Total registrations include both demo attendees, active registrations exclude the cancelled one, cancelled increases by one, and absent/attendance rate are calculated from active registrations only.

10. **Register and assign a vendor.** Select **Vendors**. Fill **Company Name**, **Contact Person Name**, **Email Address**, **Phone Number**, **Service Category**, and **Contract Status** with the fictional vendor details. Click **Register Vendor**. In its row, click the calendar-plus button labeled **Assign to event**, or choose the vendor in the assignment form. Select an **Event**, add optional **Assignment Notes**, and click **Assign Vendor**.
    - Expected: The vendor appears with a Vendor ID and Pending contract status. The assignment table shows the vendor, service category, event, event date if available, current contract status, notes, and assignment date.

11. **Demonstrate assignment validation.** Select the same **Vendor** and **Event** in the assignment form and click **Assign Vendor** again. Optionally select another existing event and click **Assign Vendor**.
    - Expected: The duplicate pair is rejected; a different vendor/event pair can be saved.

12. **Refresh and confirm persistence.** Refresh the page, then revisit Attendees, Digital Tickets, Attendance, and Vendors.
    - Expected: Saved registrations, ticket IDs/QRs, attendance records, vendor, and assignment remain in the same browser profile. Existing totals may include records from before the demo; use the recorded baseline when explaining count changes.

## Storage and cleanup note

All records are stored in browser localStorage, not a real database. Do not clear it to prepare the demo unless you explicitly intend to delete all records for this site. To keep repeat demos distinct, use a new email suffix; vendor duplicate-registration prevention is not part of this module.
