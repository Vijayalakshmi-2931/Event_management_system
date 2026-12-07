const STORAGE_KEY = "eventsphere.events.v1";
const VENUE_STORAGE_KEY = "eventsphere.venues.v1";
const RESOURCE_STORAGE_KEY = "eventsphere.resources.v1";
const ALLOCATION_STORAGE_KEY = "eventsphere.allocations.v1";
const SCHEDULE_STORAGE_KEY = "eventsphere.schedules.v1";
const ATTENDEE_STORAGE_KEY = "eventsphere.attendees.v1";
const TICKET_STORAGE_KEY = "eventsphere.tickets.v1";
const ATTENDANCE_STORAGE_KEY = "eventsphere.attendance.v1";
const VENDOR_STORAGE_KEY = "eventsphere.vendors.v1";
const VENDOR_ASSIGNMENT_STORAGE_KEY = "eventsphere.vendorAssignments.v1";
const localDevelopmentPage = window.location.protocol === "file:" || window.location.port === "5500";
const defaultApiBaseUrl = localDevelopmentPage ? "http://127.0.0.1:3000/api" : "/api";
const API_BASE_URL = (window.EVENTSPHERE_API_BASE_URL || defaultApiBaseUrl).replace(/\/+$/, "");
const RESOURCE_TYPES = ["Equipment","Audio-Visual","Furniture","Staff","Transportation"];
const VENDOR_SERVICE_CATEGORIES = ["Catering","Decoration","Photography","Sound Systems","Other"];
const VENDOR_CONTRACT_STATUSES = ["Pending","Active","Completed"];
const initialEvents = [
  {id:1,name:"TechFest 2026",type:"Conference",date:"2026-11-15",startTime:"09:00",endTime:"17:00",attendees:500,budget:50000,status:"Planned",description:"Annual technical fest with workshops, competitions and keynote sessions."},
  {id:2,name:"AI Workshop",type:"Workshop",date:"2026-11-20",startTime:"10:00",endTime:"16:00",attendees:150,budget:30000,status:"Active",description:"A practical workshop covering modern AI tools and applications."},
  {id:3,name:"Cultural Fest",type:"Concert",date:"2026-12-05",startTime:"17:00",endTime:"22:00",attendees:2000,budget:75000,status:"Planned",description:"A celebration of culture, music, dance and student talent."},
  {id:4,name:"Business Summit",type:"Corporate",date:"2026-12-12",startTime:"09:00",endTime:"18:00",attendees:500,budget:40000,status:"Planned",description:"Networking and knowledge-sharing summit for business leaders."},
  {id:5,name:"Research Symposium",type:"Seminar",date:"2026-12-18",startTime:"09:30",endTime:"16:30",attendees:300,budget:20000,status:"Planned",description:"Research presentations and discussions across emerging technologies."}
];
const initialVenues = [
  {id:"V001",name:"Main Auditorium",location:"Chennai",capacity:1500,costPerDay:75000,availability:"Available",description:"Large auditorium for conferences, performances and campus events."},
  {id:"V002",name:"Seminar Hall A",location:"Chennai",capacity:200,costPerDay:20000,availability:"Available",description:"Seminar hall suited to talks, workshops and training sessions."},
  {id:"V003",name:"Convention Hall",location:"Chennai",capacity:800,costPerDay:60000,availability:"Available",description:"Flexible convention space for exhibitions and large meetings."},
  {id:"V004",name:"Conference Room",location:"Bangalore",capacity:100,costPerDay:15000,availability:"Available",description:"Meeting room for focused business and planning sessions."},
  {id:"V005",name:"Open Air Stage",location:"Coimbatore",capacity:500,costPerDay:40000,availability:"Available",description:"Outdoor performance stage for festivals and community events."}
];
const initialResources = [
  {id:"R001",name:"Projector",type:"Equipment",totalQuantity:10,availableQuantity:10,status:"Available",description:"Portable data projectors for presentations and screenings."},
  {id:"R002",name:"Microphone",type:"Equipment",totalQuantity:20,availableQuantity:20,status:"Available",description:"Wired and wireless microphones for event speakers."},
  {id:"R003",name:"Security Staff",type:"Staff",totalQuantity:30,availableQuantity:30,status:"Available",description:"Trained event security personnel."},
  {id:"R004",name:"Bus",type:"Transportation",totalQuantity:5,availableQuantity:5,status:"Available",description:"Passenger buses for event transportation."},
  {id:"R005",name:"Conference Chairs",type:"Furniture",totalQuantity:200,availableQuantity:200,status:"Available",description:"Stackable chairs for conferences and meetings."}
];
function loadList(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    if (value !== null) { const parsed = JSON.parse(value); if (Array.isArray(parsed)) return parsed.filter(item=>item&&typeof item==="object"&&!Array.isArray(item)&&item.id!==undefined&&item.id!==null); }
    if (value !== null) return fallback.map(item => ({...item}));
  } catch (error) { console.error(`Unable to read ${key}:`, error); return fallback.map(item => ({...item})); }
  try { localStorage.setItem(key, JSON.stringify(fallback)); } catch (error) { console.error(`Unable to initialize ${key}:`, error); }
  return fallback.map(item => ({...item}));
}
function parseAttendeeRegistrations(stored) {
  if(stored===null)return [];
  try {
    const parsed=JSON.parse(stored);
    return Array.isArray(parsed)?parsed.filter(item=>item&&typeof item==="object"&&!Array.isArray(item)):[];
  } catch(error) { console.warn("Stored attendee registrations are invalid; treating them as empty.",error); return []; }
}
function hasValidAttendeeRegistrationStore(stored) {
  if(stored===null)return true;
  try {
    const parsed=JSON.parse(stored);
    return Array.isArray(parsed)&&parsed.every(item=>item&&typeof item==="object"&&!Array.isArray(item));
  }
  catch(error) { return false; }
}
function loadAttendeeRegistrations() {
  try { return parseAttendeeRegistrations(localStorage.getItem(ATTENDEE_STORAGE_KEY)); }
  catch(error) { console.error("Unable to read attendee registrations:",error); return []; }
}
function parseDigitalTickets(stored) {
  if(stored===null)return [];
  try {
    const parsed=JSON.parse(stored);
    if(!Array.isArray(parsed))return [];
    const seenTicketIds=new Set(),seenRegistrationIds=new Set();
    return parsed.filter(ticket=>{
      if(!ticket||typeof ticket!=="object"||Array.isArray(ticket)||!/^EVT\d+$/.test(String(ticket.ticketId||""))||ticket.registrationId===undefined||ticket.registrationId===null)return false;
      const ticketId=String(ticket.ticketId),registrationId=String(ticket.registrationId);
      if(seenTicketIds.has(ticketId)||seenRegistrationIds.has(registrationId))return false;
      seenTicketIds.add(ticketId);seenRegistrationIds.add(registrationId);return true;
    });
  } catch(error) { console.warn("Stored digital tickets are invalid; treating them as unavailable.",error); return []; }
}
function hasValidDigitalTicketStore(stored) {
  if(stored===null)return true;
  try {
    const parsed=JSON.parse(stored);
    if(!Array.isArray(parsed))return false;
    const tickets=parseDigitalTickets(stored);
    return tickets.length===parsed.length;
  } catch(error) { return false; }
}
function loadDigitalTickets() {
  try { return parseDigitalTickets(localStorage.getItem(TICKET_STORAGE_KEY)); }
  catch(error) { console.error("Unable to read digital tickets:",error); return []; }
}
function isAttendanceRecord(record) {
  return record&&typeof record==="object"&&!Array.isArray(record)&&/^EVT\d+$/.test(String(record.ticketId||""))&&String(record.registrationId||"").trim()&&String(record.fullName||"").trim()&&String(record.eventName||"").trim()&&typeof record.checkInDate==="string"&&validDateString(record.checkInDate)&&/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(String(record.checkInTime||""))&&record.status==="Present"&&(record.registrationStatus===undefined||["Active","Cancelled"].includes(record.registrationStatus));
}
function parseAttendanceRecords(stored) {
  if(stored===null)return [];
  try {
    const parsed=JSON.parse(stored);
    return Array.isArray(parsed)?parsed.filter(isAttendanceRecord):[];
  } catch(error) { console.warn("Stored attendance data is invalid; treating it as empty.",error); return []; }
}
function hasValidAttendanceStore(stored) {
  if(stored===null)return true;
  try {
    const parsed=JSON.parse(stored);
    return Array.isArray(parsed)&&parsed.every(isAttendanceRecord);
  } catch(error) { return false; }
}
function loadAttendanceRecords() {
  try { return parseAttendanceRecords(localStorage.getItem(ATTENDANCE_STORAGE_KEY)); }
  catch(error) { console.error("Unable to read attendance records:",error); return []; }
}
function refreshAttendanceRecords() {
  try { attendanceRecords=parseAttendanceRecords(localStorage.getItem(ATTENDANCE_STORAGE_KEY)); }
  catch(error) { console.error("Unable to refresh attendance records:",error); }
}
function parseVendors(stored) {
  if(stored===null)return [];
  try {
    const parsed=JSON.parse(stored);
    return Array.isArray(parsed)?parsed.filter(vendor=>vendor&&typeof vendor==="object"&&!Array.isArray(vendor)&&vendor.id!==undefined&&vendor.id!==null):[];
  } catch(error) { console.warn("Stored vendor data is invalid; treating it as empty.",error); return []; }
}
function hasValidVendorStore(stored) {
  if(stored===null)return true;
  try {
    const parsed=JSON.parse(stored);
    return Array.isArray(parsed)&&parsed.every(vendor=>vendor&&typeof vendor==="object"&&!Array.isArray(vendor)&&vendor.id!==undefined&&vendor.id!==null);
  } catch(error) { return false; }
}
function loadVendors() {
  try { return parseVendors(localStorage.getItem(VENDOR_STORAGE_KEY)); }
  catch(error) { console.error("Unable to read vendors:",error); return []; }
}
function refreshVendors() {
  try { vendors=parseVendors(localStorage.getItem(VENDOR_STORAGE_KEY)); }
  catch(error) { console.error("Unable to refresh vendors:",error); }
}
function isVendorAssignmentRecord(assignment) {
  return assignment&&typeof assignment==="object"&&!Array.isArray(assignment)&&assignment.id!==undefined&&assignment.id!==null&&assignment.vendorId!==undefined&&assignment.vendorId!==null&&assignment.eventId!==undefined&&assignment.eventId!==null&&typeof assignment.assignmentDate==="string"&&validDateString(assignment.assignmentDate)&&(assignment.notes===undefined||typeof assignment.notes==="string");
}
function parseVendorAssignments(stored) {
  if(stored===null)return [];
  try {
    const parsed=JSON.parse(stored);
    return Array.isArray(parsed)?parsed.filter(isVendorAssignmentRecord):[];
  } catch(error) { console.warn("Stored vendor assignment data is invalid; treating it as empty.",error); return []; }
}
function hasValidVendorAssignmentStore(stored) {
  if(stored===null)return true;
  try {
    const parsed=JSON.parse(stored);
    return Array.isArray(parsed)&&parsed.every(isVendorAssignmentRecord);
  } catch(error) { return false; }
}
function loadVendorAssignments() {
  try { return parseVendorAssignments(localStorage.getItem(VENDOR_ASSIGNMENT_STORAGE_KEY)); }
  catch(error) { console.error("Unable to read vendor assignments:",error); return []; }
}
function refreshVendorAssignments() {
  try { vendorAssignments=parseVendorAssignments(localStorage.getItem(VENDOR_ASSIGNMENT_STORAGE_KEY)); }
  catch(error) { console.error("Unable to refresh vendor assignments:",error); }
}
function isTicketableRegistration(registration) {
  return registration&&registration.id!==undefined&&registration.id!==null&&String(registration.fullName||"").trim()&&String(registration.email||"").trim()&&registration.eventId!==undefined&&registration.eventId!==null&&String(registration.category||"").trim();
}
function isRegistrationCancelled(registration) {
  return String(registration?.status||"Active").toLowerCase()==="cancelled";
}
function registrationStatusLabel(registration) {
  return isRegistrationCancelled(registration)?"Cancelled":"Active";
}
function nextTicketId(tickets) {
  const usedIds=new Set(tickets.map(ticket=>String(ticket.ticketId)));
  let number=Math.max(1000,...tickets.map(ticket=>Number(String(ticket.ticketId).match(/^EVT(\d+)$/)?.[1])||0));
  let ticketId;
  do { ticketId=`EVT${++number}`; } while(usedIds.has(ticketId));
  return ticketId;
}
function createTicketForRegistration(registration,ticketId) {
  const event=events.find(item=>String(item.id)===String(registration.eventId));
  return {
    ticketId,
    registrationId:String(registration.id),
    fullName:String(registration.fullName||""),
    email:String(registration.email||""),
    phone:String(registration.phone||""),
    eventId:registration.eventId,
    eventName:String(registration.eventName||event?.name||"Event unavailable"),
    category:String(registration.category||""),
    registrationDate:String(registration.registrationDate||"")
  };
}
function ensureTicketsForRegistrations(registrations,tickets) {
  const result=[...tickets],coveredRegistrations=new Set(result.map(ticket=>String(ticket.registrationId)));
  registrations.forEach(registration=>{
    if(!isTicketableRegistration(registration))return;
    const registrationId=String(registration.id);
    if(coveredRegistrations.has(registrationId))return;
    result.push(createTicketForRegistration(registration,nextTicketId(result)));
    coveredRegistrations.add(registrationId);
  });
  return result;
}
function refreshDigitalTickets() {
  try {
    const registrationStorage=localStorage.getItem(ATTENDEE_STORAGE_KEY);
    const ticketStorage=localStorage.getItem(TICKET_STORAGE_KEY);
    const storedRegistrations=parseAttendeeRegistrations(registrationStorage);
    const storedTickets=parseDigitalTickets(ticketStorage);
    localAttendeeRegistrations=storedRegistrations;
    rebuildAttendeeRegistrations();
    digitalTickets=storedTickets;
    if(!hasValidAttendeeRegistrationStore(registrationStorage)||!hasValidDigitalTicketStore(ticketStorage)){
      digitalTicketStorageUnavailable=true;
      console.warn("Digital tickets were not synchronized because attendee or ticket storage is malformed.");
      return;
    }
    digitalTicketStorageUnavailable=false;
    const synchronizedTickets=ensureTicketsForRegistrations(storedRegistrations,storedTickets);
    digitalTickets=synchronizedTickets;
    if(synchronizedTickets.length!==storedTickets.length)localStorage.setItem(TICKET_STORAGE_KEY,JSON.stringify(synchronizedTickets));
  } catch(error) { console.error("Unable to refresh digital tickets:",error); }
}
function refreshAttendeeRegistrations() {
  try { localAttendeeRegistrations=parseAttendeeRegistrations(localStorage.getItem(ATTENDEE_STORAGE_KEY)); rebuildAttendeeRegistrations(); }
  catch(error) { console.error("Unable to refresh attendee registrations:",error); }
}
function loadEvents() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored !== null) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) return parsed.filter(item=>item&&typeof item==="object"&&!Array.isArray(item)&&item.id!==undefined&&item.id!==null);
      return initialEvents.map(event => ({...event}));
    }
  } catch (error) { console.error("Unable to read saved events:", error); return initialEvents.map(event => ({...event})); }
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(initialEvents)); }
  catch (error) { console.error("Unable to initialize saved events:", error); }
  return initialEvents.map(event => ({...event}));
}
let events = loadEvents();
let backendEventIds = new Set();
let localAttendeeRegistrations = loadAttendeeRegistrations();
let apiAttendeeRegistrations = [];
let attendeeRegistrations = [...localAttendeeRegistrations];
let attendeeApiEvents = [];
let attendeeEventsLoading = true;
let attendeeEventsError = "";
let attendeeListLoading = true;
let attendeeListError = "";
let attendeeSubmissionInProgress = false;
let attendeeEditDatabaseId = null;
let digitalTickets = loadDigitalTickets();
let digitalTicketStorageUnavailable = false;
let attendanceRecords = loadAttendanceRecords();
let vendors = loadVendors();
let vendorAssignments = loadVendorAssignments();
const resourceStoreWasMissing = (() => { try { return localStorage.getItem(RESOURCE_STORAGE_KEY) === null; } catch { return false; } })();
let venues = loadList(VENUE_STORAGE_KEY, initialVenues);
// Recovery safeguard: an empty saved venue array must not hide the built-in
// starter venues, because event creation requires a venue selection.
if (venues.length === 0) {
  venues = initialVenues.map(venue => ({ ...venue }));
  try {
    localStorage.setItem(VENUE_STORAGE_KEY, JSON.stringify(venues));
    console.info("EventSphere: restored the five starter venues because the saved venue list was empty.");
  } catch (error) {
    console.error("Unable to restore starter venues:", error);
  }
}
let resources = loadList(RESOURCE_STORAGE_KEY, initialResources).map(item=>({
  ...item,
  id:String(item.id),
  name:String(item.name||"Unnamed resource"),
  type:RESOURCE_TYPES.includes(item.type)?item.type:"Equipment",
  totalQuantity:Number.isInteger(Number(item.totalQuantity))&&Number(item.totalQuantity)>0?Number(item.totalQuantity):0,
  status:item.status==="Unavailable"?"Unavailable":"Available",
  description:String(item.description||"")
}));
function loadAllocations() {
  try {
    const stored = localStorage.getItem(ALLOCATION_STORAGE_KEY);
    if (stored !== null) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        const seen = new Set();
        return parsed.filter(item => {
          if (!item || typeof item!=="object" || !item.id || seen.has(String(item.id)) || !Number.isInteger(Number(item.quantity)) || Number(item.quantity)<=0) return false;
          seen.add(String(item.id));
          item.quantity=Number(item.quantity);
          if(!["Allocated","Cancelled"].includes(item.status))item.status="Cancelled";
          return true;
        });
      }
      return [];
    }
  } catch (error) { console.error("Unable to read saved allocations:", error); return []; }
  const event = resourceStoreWasMissing ? events.find(item => item.name === "TechFest 2026" && item.date && item.startTime && item.endTime) : null;
  const demo = event ? [["Projector",5],["Microphone",10],["Security Staff",20],["Bus",2]].flatMap(([name,quantity],index) => {
    const resource = resources.find(item => item.name === name);
    return resource && quantity <= Number(resource.totalQuantity) ? [{id:`A${String(index+1).padStart(3,"0")}`,eventId:event.id,resourceId:resource.id,quantity,date:event.date,startTime:event.startTime,endTime:event.endTime,status:"Allocated"}] : [];
  }) : [];
  try { localStorage.setItem(ALLOCATION_STORAGE_KEY,JSON.stringify(demo)); } catch (error) { console.error("Unable to initialize allocations:",error); }
  return demo;
}
let allocations = loadAllocations();
let backendAssignmentIds = new Set();
function loadSchedules() {
  try {
    const stored=localStorage.getItem(SCHEDULE_STORAGE_KEY);
    if(stored!==null){const parsed=JSON.parse(stored);if(Array.isArray(parsed)){const seen=new Set();return parsed.filter(item=>{if(!item||item.eventId===undefined||!events.some(event=>String(event.id)===String(item.eventId))||seen.has(String(item.eventId)))return false;seen.add(String(item.eventId));return true;});}return [];}
  } catch(error){console.error("Unable to read saved schedules:",error);return [];}
  const migrated=events.filter(event=>event.venueId&&validDateString(event.date)&&event.startTime&&event.endTime&&!['Cancelled','Completed'].includes(event.status)).map(event=>({eventId:event.id,status:"Confirmed"}));
  try{localStorage.setItem(SCHEDULE_STORAGE_KEY,JSON.stringify(migrated));}catch(error){console.error("Unable to initialize schedules:",error);}
  return migrated;
}
let schedules=loadSchedules();
resources.forEach(resource=>resource.availableQuantity=resourceAvailable(resource));
if(resourceStoreWasMissing)try{localStorage.setItem(RESOURCE_STORAGE_KEY,JSON.stringify(resources));}catch(error){console.error("Unable to save initial resource availability:",error);}
let nextId = Math.max(0, ...events.map(event => Number(event.id) || 0)) + 1;
function nextSequence(storageKey,items,pattern) {
  let stored=0;try{stored=Number(localStorage.getItem(storageKey))||0;}catch{}
  const existing=Math.max(0,...items.map(item=>Number(String(item.id).match(pattern)?.[1])||0))+1;
  const next=Math.max(stored,existing);try{localStorage.setItem(storageKey,String(next));}catch{}
  return next;
}
let nextVenueNumber=nextSequence("eventsphere.venueNextId",venues,/^V(\d+)$/i);
let nextResourceNumber=nextSequence("eventsphere.resourceNextId",resources,/^R(\d+)$/i);
let nextAllocationNumber=nextSequence("eventsphere.allocationNextId",allocations,/^A(\d+)$/i);
let currentPage = 1;
const pageSize = 5;
const tableBody = document.getElementById("eventsTable");
const searchInput = document.getElementById("searchInput");
const addForm = document.getElementById("addForm");
const editForm = document.getElementById("editForm");
const toast = document.getElementById("toast");
const venueTableBody = document.getElementById("venuesTable");
const addVenueForm = document.getElementById("addVenueForm");
const editVenueForm = document.getElementById("editVenueForm");
const resourceTableBody = document.getElementById("resourcesTable");
const allocationTableBody = document.getElementById("allocationHistoryTable");
const addResourceForm = document.getElementById("addResourceForm");
const editResourceForm = document.getElementById("editResourceForm");
const allocationForm = document.getElementById("allocationForm");
const scheduleForm = document.getElementById("scheduleForm");
const schedulesTableBody = document.getElementById("schedulesTable");
let scheduleOptimizationData = null;
let scheduleOptimizationError = "";
let scheduleOptimizationLoading = false;
let scheduleOptimizationRequestId = 0;
let scheduleRecommendationTimer = null;
let scheduleRequirementQuantities = new Map();
let selectedOptimizationResources = new Map();
let resourceUtilizationData = { venues: [], resources: [], assignments: [], events: [] };
let resourceUtilizationLoading = false;
let resourceUtilizationError = "";
let resourceUtilizationRequestId = 0;
let resourceUtilizationRecommendations = null;
let resourceUtilizationRecommendationError = "";
let resourceUtilizationDebounce = null;
let toastTimer;
let currentVenuePage = 1;
let currentResourcePage = 1;
const venuePageSize = 5;
let currentView = "events";
let currentReportData = {};
const EXPENSE_CATEGORIES = ["Venue", "Catering", "Staffing", "Marketing", "Logistics", "Equipment"];
let financeEvents = [];
let financeEventsLoading = false;
let financeEventsError = "";
let budgetRecords = [];
let budgetRecordsLoading = false;
let budgetRecordsError = "";
let budgetEditId = null;
let budgetSubmissionInProgress = false;
let expenseRecords = [];
let expenseRecordsLoading = false;
let expenseRecordsError = "";
let expenseEditId = null;
let expenseSubmissionInProgress = false;
let expenseSummary = null;
let expenseSummaryLoading = false;
let expenseSummaryError = "";
let pendingApprovalRecords = [];
let approvalSummary = null;
let approvalDataLoading = false;
let approvalDataError = "";
let approvalDecisionInProgress = false;
let organizerDashboardData = null;
let organizerDashboardLoading = false;
let organizerDashboardError = "";
let organizerDashboardRequestId = 0;
let eventPerformanceReportData = null;
let eventPerformanceReportLoading = false;
let eventPerformanceReportError = "";
let eventPerformanceReportRequestId = 0;
let attendeeRegistrationReportData = null;
let attendeeRegistrationReportLoading = false;
let attendeeRegistrationReportError = "";
let attendeeRegistrationReportRequestId = 0;
let eventBudgetReportData = null;
let eventBudgetReportLoading = false;
let eventBudgetReportError = "";
let eventBudgetReportRequestId = 0;
let vendorPerformanceError = "";

function formatDate(value) {
  if (!value) return "—";
  const [y,m,d] = value.split("-").map(Number);
  return `${String(d).padStart(2,"0")}-${String(m).padStart(2,"0")}-${y}`;
}
function money(value) { return Number(value || 0).toLocaleString("en-IN"); }
function statusClass(status) { return `status-${String(status).toLowerCase()}`; }
function dateToday() { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`; }
function timeNow() { const date=new Date(); return `${String(date.getHours()).padStart(2,"0")}:${String(date.getMinutes()).padStart(2,"0")}:${String(date.getSeconds()).padStart(2,"0")}`; }
function hasUpcomingBooking(venueId) {
  return events.some(event => {const schedule=scheduleForEvent(event.id);return event.venueId===venueId&&event.date>=dateToday()&&!['Cancelled','Completed'].includes(event.status)&&schedule?.status!=="Cancelled";});
}
function venueAvailability(venue) { return hasUpcomingBooking(venue.id) ? "Booked" : "Available"; }
function bookingConflict(venueId, date, startTime, endTime, ignoreId) {
  if (!venueId || !date || !startTime || !endTime) return null;
  const scheduledIds=new Set(schedules.map(item=>String(item.eventId)));
  const blocked=schedules.filter(item=>item.status!=="Cancelled").map(item=>events.find(event=>String(event.id)===String(item.eventId))).filter(Boolean);
  const legacy=events.filter(event=>event.venueId&&!scheduledIds.has(String(event.id)));
  return [...blocked,...legacy].find(event => String(event.id)!==String(ignoreId) && String(event.venueId)===String(venueId) && event.date===date && !["Cancelled","Completed"].includes(event.status) && startTime < event.endTime && endTime > event.startTime) || null;
}
function validDateString(value) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value||"")))return false;
  const [year,month,day]=value.split("-").map(Number),date=new Date(`${value}T00:00:00`);
  return !Number.isNaN(date.getTime())&&date.getFullYear()===year&&date.getMonth()+1===month&&date.getDate()===day;
}
function timeMinutes(value) { const [hours,minutes] = String(value || "").split(":").map(Number); return hours*60+minutes; }
function allocationEvent(allocation) { return events.find(event => String(event.id) === String(allocation.eventId)); }
function allocationIsActive(allocation) {
  const event = allocationEvent(allocation);
  return allocation.status === "Allocated" && event && !["Cancelled","Completed"].includes(event.status);
}
function activeResourceAllocations(resourceId, ignoreIds = []) {
  const ignored = new Set(ignoreIds.map(String));
  const seen = new Set();
  return allocations.filter(allocation => {
    const key = String(allocation.id);
    if (seen.has(key) || ignored.has(key) || String(allocation.resourceId) !== String(resourceId) || !allocationIsActive(allocation)) return false;
    seen.add(key); return true;
  });
}
function peakAllocatedForSlot(resourceId,date,startTime,endTime,ignoreIds=[]) {
  if (!date || !startTime || !endTime) return 0;
  const start=timeMinutes(startTime), end=timeMinutes(endTime);
  const overlaps=activeResourceAllocations(resourceId,ignoreIds).filter(item => item.date===date && timeMinutes(item.startTime)<end && timeMinutes(item.endTime)>start);
  const points=[start,...overlaps.map(item=>timeMinutes(item.startTime)).filter(point=>point>=start&&point<end)];
  return Math.max(0,...points.map(point=>overlaps.filter(item=>timeMinutes(item.startTime)<=point&&timeMinutes(item.endTime)>point).reduce((sum,item)=>sum+Number(item.quantity||0),0)));
}
function peakAllocated(resourceId) {
  const rows=activeResourceAllocations(resourceId);
  const days=[...new Set(rows.map(item=>item.date))];
  return Math.max(0,...days.map(date=>{
    const dayRows=rows.filter(item=>item.date===date);
    return Math.max(0,...dayRows.map(point=>timeMinutes(point.startTime)).map(point=>dayRows.filter(item=>timeMinutes(item.startTime)<=point&&timeMinutes(item.endTime)>point).reduce((sum,item)=>sum+Number(item.quantity||0),0)));
  }));
}
function resourceAvailable(resource) { return resource.status === "Unavailable" ? 0 : Math.max(0,Number(resource.totalQuantity||0)-peakAllocated(resource.id)); }
function resourceState(resource) {
  if (resource.status === "Unavailable") return "Unavailable";
  return peakAllocated(resource.id)>0 ? "In Use" : "Available";
}
function allocationSlot(eventId,resourceId,ignoreId) {
  const event=events.find(item=>String(item.id)===String(eventId));
  const resource=resources.find(item=>String(item.id)===String(resourceId));
  if (!event || !resource || !event.date || !event.startTime || !event.endTime) return {event,resource,available:0,peak:0};
  const ignoreIds=[ignoreId].filter(Boolean);
  const peak=peakAllocatedForSlot(resource.id,event.date,event.startTime,event.endTime,ignoreIds);
  return {event,resource,available:resource.status==="Unavailable"?0:Math.max(0,Number(resource.totalQuantity)-peak),peak};
}
function eventAllocationScheduleError(eventId,date,startTime,endTime,status) {
  if(["Cancelled","Completed"].includes(status))return "";
  const linked=allocations.filter(item=>String(item.eventId)===String(eventId)&&item.status==="Allocated");
  const byResource=new Map();
  linked.forEach(item=>{if(!byResource.has(item.resourceId))byResource.set(item.resourceId,[]);byResource.get(item.resourceId).push(item);});
  for(const [resourceId,items] of byResource){
    const resource=resources.find(item=>item.id===resourceId);
    if(!resource)continue;
    if(resource.status==="Unavailable")return `${resource.name} is marked unavailable.`;
    const base=peakAllocatedForSlot(resourceId,date,startTime,endTime,items.map(item=>item.id));
    const requested=items.reduce((sum,item)=>sum+Number(item.quantity||0),0);
    if(base+requested>Number(resource.totalQuantity))return `${resource.name} already allocated during this period.`;
  }
  return "";
}
function syncAllocationSelectors() {
  const eventSelect=allocationForm.elements.eventId, resourceSelect=allocationForm.elements.resourceId;
  const oldEvent=eventSelect.value, oldResource=resourceSelect.value;
  eventSelect.innerHTML='<option value="">Select event</option>'+events.map(event=>`<option value="${escapeHtml(event.id)}">${escapeHtml(event.name)} (${escapeHtml(event.id)})</option>`).join("");
  resourceSelect.innerHTML='<option value="">Select resource</option>'+resources.map(resource=>`<option value="${escapeHtml(resource.id)}">${escapeHtml(resource.name)} · ${escapeHtml(resource.type)}</option>`).join("");
  if (events.some(event=>String(event.id)===oldEvent)) eventSelect.value=oldEvent;
  if (resources.some(resource=>resource.id===oldResource)) resourceSelect.value=oldResource;
  updateAllocationSchedule();
}
function updateAllocationSchedule() {
  const editingId=allocationForm.elements.id.value;
  const {event,resource,available}=allocationSlot(allocationForm.elements.eventId.value,allocationForm.elements.resourceId.value,editingId);
  const schedule=document.getElementById("allocationSchedule");
  schedule.textContent=event ? (event.date&&event.startTime&&event.endTime ? `Schedule: ${formatDate(event.date)} · ${event.startTime}–${event.endTime}` : "This event needs a valid date, start time, and end time before resources can be allocated.") : "Event date and time are loaded from the selected event.";
  document.getElementById("allocationAvailable").textContent=resource ? `${available} of ${resource.totalQuantity} available for this event time` : "Select event and resource";
}
function syncResourceAvailability() { resources.forEach(resource=>resource.availableQuantity=resourceAvailable(resource)); }
function persistResources() { syncResourceAvailability(); try { localStorage.setItem(RESOURCE_STORAGE_KEY,JSON.stringify(resources)); } catch(error) { showToast("Could not save resources in this browser."); console.error(error); } }
function persistAllocations() {
  syncResourceAvailability();
  try { localStorage.setItem(ALLOCATION_STORAGE_KEY,JSON.stringify(allocations)); localStorage.setItem(RESOURCE_STORAGE_KEY,JSON.stringify(resources)); }
  catch(error) { showToast("Could not save allocations in this browser."); console.error(error); }
}
function populateVenueSelectors() {
  document.querySelectorAll(".venue-select").forEach(select => {
    const selected = select.value;
    const form = select.form;
    const date = form.elements.date?.value;
    const start = form.elements.startTime?.value;
    const end = form.elements.endTime?.value;
    const ignoreId = Number(form.elements.id?.value) || null;
    select.innerHTML = '<option value="">Select venue</option>' + venues.map(venue => {
      const conflict = bookingConflict(venue.id,date,start,end,ignoreId);
      const label = `${venue.name} — ${venue.location} · capacity ${Number(venue.capacity).toLocaleString("en-IN")} · ₹${money(venue.costPerDay)} / day${conflict ? " · conflicts with a booking" : ""}`;
      return `<option value="${escapeHtml(venue.id)}">${escapeHtml(label)}</option>`;
    }).join("");
    if (venues.some(venue => venue.id === selected)) select.value = selected;
    updateVenueInfo(form);
  });
}
function updateVenueInfo(form) {
  const info = form.querySelector(".venue-selection-info");
  if (!info) return;
  const venue = venues.find(item => item.id === form.elements.venueId.value);
  if (!venue) { info.textContent = "Select a venue to see its capacity and daily cost."; return; }
  const conflict = bookingConflict(venue.id,form.elements.date.value,form.elements.startTime.value,form.elements.endTime.value,Number(form.elements.id?.value) || null);
  info.textContent = `${venue.name} · ${venue.location} · Capacity ${Number(venue.capacity).toLocaleString("en-IN")} · ₹${money(venue.costPerDay)} per day${conflict ? ` · Venue Conflict: ${venue.name} is already booked during this time.` : " · Available for the selected time."}`;
}
function persistEvents() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(events)); }
  catch (error) { showToast("Could not save events in this browser."); console.error(error); }
}
function persistVenues() {
  try { localStorage.setItem(VENUE_STORAGE_KEY, JSON.stringify(venues)); }
  catch (error) { showToast("Could not save venues in this browser."); console.error(error); }
}
function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}
function filteredEvents() {
  const term = searchInput.value.trim().toLowerCase();
  return events.filter(event => {
    const venue = venues.find(item => String(item.id) === String(event.venueId)) || (event.venueName ? {name:event.venueName,location:""} : null);
    return [event.id,event.name,event.type,event.status,event.date,event.description,venue?.name,venue?.location].some(value => String(value ?? "").toLowerCase().includes(term));
  });
}
function render() {
  populateVenueSelectors();
  populateAttendeeEventSelectors();
  syncAllocationSelectors();
  const filtered = filteredEvents();
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  currentPage = Math.min(currentPage, pages);
  const start = (currentPage - 1) * pageSize;
  const visible = filtered.slice(start, start + pageSize);
  tableBody.innerHTML = "";
  if (!visible.length) {
    tableBody.innerHTML = '<tr><td colspan="9" class="empty-row" style="text-align:center;padding:24px;color:#71819a">No events found. Try another search or add an event.</td></tr>';
  } else visible.forEach((event, index) => {
    const row = document.createElement("tr");
    row.innerHTML = `<td>${escapeHtml(event.id)}</td><td><strong>${escapeHtml(event.name)}</strong></td><td>${escapeHtml(event.type)}</td><td>${formatDate(event.date)}</td><td>${escapeHtml(venues.find(venue => venue.id === event.venueId)?.name || "—")}</td><td>${Number(event.attendees).toLocaleString("en-IN")}</td><td>${money(event.budget)}</td><td><span class="status ${statusClass(event.status)}">${escapeHtml(event.status)}</span></td><td><div class="action-buttons"><button class="action-btn view-btn" data-action="view" data-id="${escapeHtml(event.id)}" title="View details" aria-label="View ${escapeHtml(event.name)}"><i class="fa-regular fa-eye"></i></button><button class="action-btn edit-btn" data-action="edit" data-id="${escapeHtml(event.id)}" title="Edit event" aria-label="Edit ${escapeHtml(event.name)}"><i class="fa-solid fa-pen"></i></button><button class="action-btn delete-btn" data-action="delete" data-id="${escapeHtml(event.id)}" title="Delete event" aria-label="Delete ${escapeHtml(event.name)}"><i class="fa-solid fa-trash"></i></button></div></td>`;
    tableBody.appendChild(row);
  });
  document.getElementById("totalEvents").textContent = events.length;
  const today = new Date(); today.setHours(0,0,0,0);
  document.getElementById("upcomingEvents").textContent = events.filter(event => new Date(`${event.date}T00:00:00`) >= today && !["Cancelled","Completed"].includes(event.status)).length;
  document.getElementById("eventAvailableVenues").textContent = venues.filter(venue => venueAvailability(venue) === "Available").length;
  document.getElementById("eventResourceCount").textContent = resources.length;
  document.getElementById("tableSummary").textContent = filtered.length ? `Showing ${start+1} to ${Math.min(start+pageSize,filtered.length)} of ${filtered.length} events` : "Showing 0 events";
  document.querySelector(".page-number").textContent = currentPage;
  document.getElementById("prevPage").disabled = currentPage === 1;
  document.getElementById("nextPage").disabled = currentPage === pages;
  document.getElementById("prevPage").style.opacity = currentPage === 1 ? ".45" : "1";
  document.getElementById("nextPage").style.opacity = currentPage === pages ? ".45" : "1";
  renderVenues();
  renderResources();
  renderScheduling();
  renderReports();
  renderAttendees();
  renderDigitalTickets();
  renderAttendanceRecords();
  renderVendors();
  renderVendorAssignments();
  renderBudgetRecords();
  renderExpenseRecords();
  renderExpenseBudgetSummary();
}
function persistSchedules(){try{localStorage.setItem(SCHEDULE_STORAGE_KEY,JSON.stringify(schedules));}catch(error){showToast("Could not save schedules in this browser.");console.error(error);}}
function scheduleForEvent(eventId){return schedules.find(item=>String(item.eventId)===String(eventId));}
function renderScheduleRecommendations(){
  const message=document.getElementById("scheduleRecommendationMessage"),host=document.getElementById("scheduleRecommendations");
  if(scheduleOptimizationLoading){message.textContent="Checking the latest backend availability…";host.innerHTML="";return;}
  if(scheduleOptimizationError){message.textContent=scheduleOptimizationError;host.innerHTML="";return;}
  if(!scheduleOptimizationData){message.textContent="Choose an event date and time, then refresh to check backend availability.";host.innerHTML="";return;}
  const {venueRecommendations=[],resourceRecommendations=[]}=scheduleOptimizationData;
  message.textContent=scheduleOptimizationData.meta?.message||"Recommendations use the requirements entered below.";
  const venuesHtml=venueRecommendations.length?venueRecommendations.map(item=>{const selected=String(scheduleForm.elements.venueId.value)===`api:${item.id}`;const tag=item.recommended?"Suitable":"Unavailable";const utilization=Number.isFinite(Number(item.utilizationPercent))?` · ${item.utilizationPercent}% calendar use that day`:"";return `<article class="optimization-card"><span><strong>${escapeHtml(item.venue_name)}</strong> <span class="optimization-tag ${item.recommended?"":"warning"}">${tag}</span></span><small>${escapeHtml(item.location||"Location not set")} · Capacity ${Number(item.capacity).toLocaleString("en-IN")}${utilization}</small><span class="optimization-reason">${escapeHtml(item.reason)}</span><button type="button" data-optimization-venue="${item.id}" ${item.recommended?"":"disabled"}>${selected?"Selected":"Use venue"}</button></article>`;}).join(""):'<p class="schedule-empty">No venues are registered in the backend yet.</p>';
  const resourcesHtml=resourceRecommendations.length?resourceRecommendations.map(item=>{const selected=selectedOptimizationResources.has(String(item.id));const quantity=scheduleRequirementQuantities.get(String(item.id))||item.estimated_required_quantity||"";const badge=item.shortage_quantity>0?`Short by ${item.shortage_quantity}`:item.overbooked?"Overbooked":item.fullyUtilized?"Fully utilized":item.unused?"Unused":item.available?"Available":"Unavailable";const tone=item.shortage_quantity>0||item.overbooked||item.fullyUtilized||!item.available?"warning":"";const utilization=Number.isFinite(Number(item.utilizationPercent))?` · ${item.utilizationPercent}% peak inventory use`:"";const estimate=item.estimated_required_quantity?` · Estimated need ${item.estimated_required_quantity}`:" · Requirement estimate unavailable";const alternatives=(item.alternative_candidates||[]).map(candidate=>candidate.resource_name).join(", ");return `<article class="optimization-card"><span><strong>${escapeHtml(item.resource_name)}</strong> <span class="optimization-tag ${tone}">${badge}</span></span><small>${escapeHtml(item.category)} · ${item.availableQuantity} of ${item.total_quantity} available for this time${estimate}${utilization}</small><span class="optimization-reason">${escapeHtml(item.reason)}</span>${alternatives?`<small>Alternative candidates for organizer review: ${escapeHtml(alternatives)}</small>`:""}<label class="optimization-reason">Requested quantity <input type="number" min="1" max="${Math.max(1,item.availableQuantity)}" step="1" placeholder="Unknown" value="${escapeHtml(quantity)}" data-recommendation-quantity="${item.id}" aria-label="Required quantity for ${escapeHtml(item.resource_name)}"></label><button type="button" data-optimization-resource="${item.id}" ${item.recommended||selected?"":"disabled"}>${selected?"Remove":"Select"}</button></article>`;}).join(""):'<p class="schedule-empty">No resources are registered in the backend yet.</p>';
  host.innerHTML=`<section class="optimization-group"><h3>Venue matches</h3>${venuesHtml}</section><section class="optimization-group"><h3>Equipment and resources</h3>${resourcesHtml}</section>`;
}
async function refreshScheduleRecommendations(){
  const eventId=Number(scheduleForm.elements.eventId.value),date=scheduleForm.elements.date.value,start_time=scheduleForm.elements.startTime.value,end_time=scheduleForm.elements.endTime.value,expected_attendees=Number(scheduleForm.elements.attendees.value);
  if(!eventId||!validDateString(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(start_time)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(end_time)||end_time<=start_time||!Number.isInteger(expected_attendees)||expected_attendees<0){scheduleOptimizationData=null;scheduleOptimizationLoading=false;scheduleOptimizationError="Select an existing backend event and enter a valid date, time range, and attendee count.";renderScheduleRecommendations();return;}
  const requestId=++scheduleOptimizationRequestId;scheduleOptimizationLoading=true;scheduleOptimizationError="";renderScheduleRecommendations();
  const requirements=[...scheduleRequirementQuantities.entries()].map(([resource_id,quantity])=>({resource_id:Number(resource_id),quantity:Number(quantity)})).filter(item=>Number.isInteger(item.quantity)&&item.quantity>0);
  try{const day=encodeURIComponent(date);const [venueUtilization,resourceUtilization,eventResponse]=await Promise.all([financeApiRequest(`/venues/utilization?from=${day}&to=${day}`),financeApiRequest(`/resources/utilization?from=${day}&to=${day}`),financeApiRequest("/events")]);const backendEvent=eventResponse.data.find(item=>Number(item.id)===eventId);if(!backendEvent)throw new Error("The selected event was not found in the backend.");const forecastBody={event_id:eventId,date,start_time,end_time,requirements};if(expected_attendees!==Number(backendEvent.expected_attendees))forecastBody.attendee_forecast_override=expected_attendees;const response=await financeApiRequest("/optimization/forecast",{method:"POST",body:JSON.stringify(forecastBody)});if(requestId!==scheduleOptimizationRequestId)return;const payload=response.data,venueUse=new Map(venueUtilization.data.map(item=>[item.id,item.utilizationPercent])),resourceUse=new Map(resourceUtilization.data.map(item=>[item.id,item.utilizationPercent]));const venueRecommendations=payload.venue_capacity_requirement.venue_recommendations.map(item=>({...item,utilizationPercent:venueUse.get(item.id)??0}));const resourceRecommendations=payload.resource_requirement_forecast.recommendations.map(item=>({...item,utilizationPercent:resourceUse.get(item.id)??0}));scheduleOptimizationData={event:payload.event,schedule:payload.schedule,venueRecommendations,resourceRecommendations,attendanceForecast:payload.attendance_forecast,meta:{message:`Attendee estimate: ${payload.attendance_forecast.estimated_attendees} (${payload.attendance_forecast.source}). ${payload.resource_requirement_forecast.message}`}};scheduleOptimizationError="";}
  catch(error){if(requestId!==scheduleOptimizationRequestId)return;scheduleOptimizationData=null;scheduleOptimizationError=error.message||"Could not load backend recommendations.";}
  finally{if(requestId===scheduleOptimizationRequestId){scheduleOptimizationLoading=false;renderScheduleRecommendations();syncScheduleSelectors();}}
}
function syncScheduleSelectors(){
  const eventSelect=scheduleForm.elements.eventId,venueSelect=scheduleForm.elements.venueId;
  const eventId=eventSelect.value,venueId=venueSelect.value;
  eventSelect.innerHTML='<option value="">Select event</option>'+events.filter(item=>!['Cancelled','Completed'].includes(item.status)).map(item=>`<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)} (${escapeHtml(item.id)})</option>`).join("");
  venueSelect.innerHTML='<option value="">Select venue</option>'+venues.map(item=>`<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)} · ${escapeHtml(item.location)} · capacity ${Number(item.capacity).toLocaleString("en-IN")}</option>`).join("");
  if(events.some(item=>String(item.id)===String(eventId)))eventSelect.value=eventId;
  if(venues.some(item=>String(item.id)===String(venueId)))venueSelect.value=venueId;
  const selectedEvent=events.find(item=>String(item.id)===String(eventSelect.value));document.getElementById("scheduleEventType").textContent=selectedEvent?selectedEvent.type:"Select an event";updateScheduleVenueInfo();renderScheduleResourceRows();
}
const syncScheduleSelectorsWithoutApi=syncScheduleSelectors;
syncScheduleSelectors=function(){const previous=scheduleForm.elements.venueId.value;syncScheduleSelectorsWithoutApi();const select=scheduleForm.elements.venueId;const apiVenues=scheduleOptimizationData?.venueRecommendations||[];apiVenues.forEach(item=>{if(![...select.options].some(option=>option.value===`api:${item.id}`))select.insertAdjacentHTML("beforeend",`<option value="api:${item.id}">${escapeHtml(item.venue_name)} · ${escapeHtml(item.location||"")} · capacity ${Number(item.capacity).toLocaleString("en-IN")} · backend</option>`);});if(previous.startsWith("api:")&&apiVenues.some(item=>`api:${item.id}`===previous))select.value=previous;updateScheduleVenueInfo();};
function updateScheduleEvent(){const event=events.find(item=>String(item.id)===String(scheduleForm.elements.eventId.value));document.getElementById("scheduleEventType").textContent=event?event.type:"Select an event";if(!event)return; if(!scheduleForm.elements.originalEventId.value){scheduleForm.elements.date.value=event.date||"";scheduleForm.elements.startTime.value=event.startTime||"";scheduleForm.elements.endTime.value=event.endTime||"";scheduleForm.elements.attendees.value=event.attendees??"";if(event.venueId)scheduleForm.elements.venueId.value=event.venueId;}updateScheduleVenueInfo();renderScheduleResourceRows();}
function updateScheduleVenueInfo(){const venue=venues.find(item=>item.id===scheduleForm.elements.venueId.value),info=document.getElementById("scheduleVenueInfo");if(!venue){info.textContent="Select a venue to check capacity and cost.";return;}const conflict=bookingConflict(venue.id,scheduleForm.elements.date.value,scheduleForm.elements.startTime.value,scheduleForm.elements.endTime.value,scheduleForm.elements.eventId.value);info.textContent=`${venue.name} · ${venue.location} · Capacity ${Number(venue.capacity).toLocaleString("en-IN")} · ₹${money(venue.costPerDay)} per day${conflict?` · Venue Conflict: ${venue.name} is already booked during this time.`:" · Available for the selected time."}`;}
const updateScheduleVenueInfoWithoutApi=updateScheduleVenueInfo;
updateScheduleVenueInfo=function(){const value=scheduleForm.elements.venueId.value;if(value.startsWith("api:")){const id=Number(value.slice(4)),venue=scheduleOptimizationData?.venueRecommendations?.find(item=>item.id===id),info=document.getElementById("scheduleVenueInfo");if(!venue){info.textContent="Refresh availability before using this backend venue.";return;}info.textContent=`${venue.venue_name} · ${venue.location||"Location not set"} · Capacity ${Number(venue.capacity).toLocaleString("en-IN")} · ${venue.reason} Rechecked when you confirm.`;return;}updateScheduleVenueInfoWithoutApi();};
function renderScheduleResourceRows(){
  const host=document.getElementById("scheduleResourceRows"),existing=new Map([...host.querySelectorAll("[data-schedule-resource]")].map(input=>[input.dataset.scheduleResource,input.value]));
  const currentId=scheduleForm.elements.eventId.value;
  host.innerHTML=resources.length?resources.map(resource=>{const ownIds=allocations.filter(item=>String(item.eventId)===String(currentId)&&item.status==="Allocated"&&String(item.resourceId)===String(resource.id)).map(item=>item.id);const available=resource.status==="Unavailable"?0:Math.max(0,Number(resource.totalQuantity)-peakAllocatedForSlot(resource.id,scheduleForm.elements.date.value,scheduleForm.elements.startTime.value,scheduleForm.elements.endTime.value,ownIds));const value=existing.get(resource.id)||"0";return `<label class="schedule-resource-row"><span><strong>${escapeHtml(resource.name)}</strong><small>${escapeHtml(resource.type)} · ${available} of ${resource.totalQuantity} available</small></span><input data-schedule-resource="${escapeHtml(resource.id)}" type="number" min="0" max="${available}" step="1" value="${escapeHtml(value)}" aria-label="Quantity of ${escapeHtml(resource.name)}"></label>`;}).join(""):'<p class="schedule-empty">Add resources in Resource Management before allocating them.</p>';
}
function validateSchedule(){
  const event=events.find(item=>String(item.id)===String(scheduleForm.elements.eventId.value));
  const venue=venues.find(item=>item.id===scheduleForm.elements.venueId.value);
  const date=scheduleForm.elements.date.value,start=scheduleForm.elements.startTime.value,end=scheduleForm.elements.endTime.value,attendees=Number(scheduleForm.elements.attendees.value),ignoreId=scheduleForm.elements.eventId.value;
  if(!event)return {error:"Select an existing event."};
  if(!validDateString(date))return {error:"Enter a valid event date."};
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(end)||end<=start)return {error:"Enter valid times. End time must be later than start time."};
  if(!venue)return {error:"Select a valid venue."};
  if(!Number.isInteger(attendees)||attendees<0)return {error:"Expected attendees must be a whole number of zero or more."};
  if(attendees>Number(venue.capacity))return {error:"Selected venue does not have sufficient capacity."};
  if(venue.availability==="Unavailable")return {error:`${venue.name} is marked unavailable.`};
  const conflict=bookingConflict(venue.id,date,start,end,ignoreId);if(conflict)return {error:`Venue Conflict: ${venue.name} is already booked during this time.`};
  const requested=[];
  for(const input of scheduleForm.querySelectorAll("[data-schedule-resource]")){const qty=Number(input.value),resource=resources.find(item=>item.id===input.dataset.scheduleResource);if(!Number.isInteger(qty)||qty<0)return {error:"Resource quantities must be whole numbers of zero or more."};if(!qty)continue;if(!resource)return {error:"A selected resource is no longer available."};if(resource.status==="Unavailable")return {error:`${resource.name} is marked unavailable.`};const ownIds=allocations.filter(item=>String(item.eventId)===String(ignoreId)&&item.status==="Allocated"&&String(item.resourceId)===String(resource.id)).map(item=>item.id);const used=peakAllocatedForSlot(resource.id,date,start,end,ownIds);if(used+qty>Number(resource.totalQuantity)){const label=resource.name.toLowerCase()==="projector"?"Projector":resource.name;return {error:`${label} already allocated during this period.`};}requested.push({resource,quantity:qty});}
  return {event,venue,date,start,end,attendees,requested};
}
const validateScheduleUsingLocalCatalog=validateSchedule;
validateSchedule=function(){
  const selectedVenueId=scheduleForm.elements.venueId.value;
  if(!selectedVenueId.startsWith("api:"))return validateScheduleUsingLocalCatalog();
  const event=events.find(item=>String(item.id)===String(scheduleForm.elements.eventId.value)),venue=scheduleOptimizationData?.venueRecommendations?.find(item=>item.id===Number(selectedVenueId.slice(4)));
  const date=scheduleForm.elements.date.value,start=scheduleForm.elements.startTime.value,end=scheduleForm.elements.endTime.value,attendees=Number(scheduleForm.elements.attendees.value),ignoreId=scheduleForm.elements.eventId.value;
  if(!event)return {error:"Select an existing event."};
  if(!validDateString(date))return {error:"Enter a valid event date."};
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(end)||end<=start)return {error:"Enter valid times. End time must be later than start time."};
  if(!venue)return {error:"Refresh backend recommendations and select an available venue."};
  if(!Number.isInteger(attendees)||attendees<0)return {error:"Expected attendees must be a whole number of zero or more."};
  if(!venue.recommended||attendees>Number(venue.capacity))return {error:venue.reason};
  const requested=[];
  for(const input of scheduleForm.querySelectorAll("#scheduleResourceRows [data-schedule-resource]")){const qty=Number(input.value),resource=resources.find(item=>String(item.id)===String(input.dataset.scheduleResource));if(!Number.isInteger(qty)||qty<0)return {error:"Resource quantities must be whole numbers of zero or more."};if(!qty)continue;if(!resource)return {error:"A selected resource is no longer available."};if(resource.status==="Unavailable")return {error:`${resource.name} is marked unavailable.`};const ownIds=allocations.filter(item=>String(item.eventId)===String(ignoreId)&&item.status==="Allocated"&&String(item.resourceId)===String(resource.id)).map(item=>item.id);if(peakAllocatedForSlot(resource.id,date,start,end,ownIds)+qty>Number(resource.totalQuantity))return {error:`${resource.name} is already allocated during this period.`};requested.push({resource,quantity:qty});}
  return {event,venue:{id:selectedVenueId,_apiVenueId:venue.id,name:venue.venue_name,location:venue.location,capacity:venue.capacity,availability:venue.availability_status,costPerDay:0},date,start,end,attendees,requested};
};
function renderScheduling(){
  if(!scheduleForm)return;
  syncScheduleSelectors();
  const term=searchInput.value.trim().toLowerCase(),status=document.getElementById("scheduleStatusFilter").value,dateFilter=document.getElementById("scheduleDateFilter").value;
  const rows=schedules.map(schedule=>({schedule,event:events.find(item=>String(item.id)===String(schedule.eventId))})).filter(item=>item.event).filter(({schedule,event})=>{const venue=(venues.find(item=>String(item.id)===String(event.venueId))||(event.venueName?{name:event.venueName,location:""}:null)),text=[event.name,event.type,event.date,venue?.name,venue?.location,schedule.status].some(value=>String(value||"").toLowerCase().includes(term));return text&&(status==="all"||schedule.status===status)&&(!dateFilter||event.date===dateFilter);}).sort((a,b)=>`${a.event.date}${a.event.startTime}`.localeCompare(`${b.event.date}${b.event.startTime}`));
  schedulesTableBody.innerHTML=rows.length?rows.map(({schedule,event})=>{const venue=(venues.find(item=>String(item.id)===String(event.venueId))||(event.venueName?{name:event.venueName,location:""}:null)),assigned=allocations.filter(item=>String(item.eventId)===String(event.id)&&item.status==="Allocated"),resourcesText=assigned.map(item=>`${resources.find(resource=>resource.id===item.resourceId)?.name||item.resourceName||"Resource"} × ${item.quantity}`).join(", ")||"None";return `<tr><td><strong>${escapeHtml(event.name)}</strong></td><td>${escapeHtml(event.type)}</td><td>${formatDate(event.date)}</td><td>${escapeHtml(event.startTime)}</td><td>${escapeHtml(event.endTime)}</td><td>${escapeHtml(venue?.name||"Venue removed")}</td><td>${Number(event.attendees).toLocaleString("en-IN")}</td><td>${escapeHtml(resourcesText)}</td><td><span class="status ${schedule.status==="Cancelled"?"status-cancelled":"status-active"}">${escapeHtml(schedule.status)}</span></td><td><div class="action-buttons"><button class="action-btn view-btn" data-schedule-action="view" data-id="${escapeHtml(event.id)}" title="View schedule" aria-label="View schedule"><i class="fa-regular fa-eye"></i></button>${schedule.status!=="Cancelled"?`<button class="action-btn edit-btn" data-schedule-action="edit" data-id="${escapeHtml(event.id)}" title="Edit schedule" aria-label="Edit schedule"><i class="fa-solid fa-pen"></i></button><button class="action-btn delete-btn" data-schedule-action="cancel" data-id="${escapeHtml(event.id)}" title="Cancel schedule" aria-label="Cancel schedule"><i class="fa-solid fa-ban"></i></button>`:""}</div></td></tr>`;}).join(""):'<tr><td colspan="10" class="empty-row">No schedules match the current search or filters.</td></tr>';
  document.getElementById("scheduleTableSummary").textContent=`Showing ${rows.length} schedule${rows.length===1?"":"s"}`;
  const active=schedules.filter(item=>item.status!=="Cancelled").map(item=>events.find(event=>String(event.id)===String(item.eventId))).filter(Boolean);document.getElementById("scheduledEventCount").textContent=active.length;document.getElementById("scheduleAvailableVenues").textContent=venues.filter(venue=>venue.availability!=="Unavailable"&&!bookingConflict(venue.id,dateToday(),"00:00","23:59",null)).length;document.getElementById("scheduleResourceTypes").textContent=new Set(resources.map(item=>item.type)).size;document.getElementById("scheduleAttendees").textContent=active.reduce((sum,item)=>sum+Number(item.attendees||0),0).toLocaleString("en-IN");
  renderScheduleCalendar();
}
function renderScheduleCalendar(){const date=document.getElementById("calendarDate").value||scheduleForm.elements.date.value||dateToday();const entries=schedules.filter(item=>item.status!=="Cancelled").map(item=>({schedule:item,event:events.find(event=>String(event.id)===String(item.eventId))})).filter(item=>item.event&&item.event.date===date).sort((a,b)=>a.event.startTime.localeCompare(b.event.startTime));document.getElementById("scheduleCalendar").innerHTML=`<strong>${formatDate(date)}</strong>${entries.length?entries.map(({event})=>`<article class="calendar-event"><span>${escapeHtml(event.startTime)}–${escapeHtml(event.endTime)}</span><strong>${escapeHtml(event.name)}</strong><small>${escapeHtml((venues.find(item=>String(item.id)===String(event.venueId))||(event.venueName?{name:event.venueName,location:""}:null))?.name||"Venue removed")} · ${Number(event.attendees).toLocaleString("en-IN")} attendees</small></article>`).join(""):'<p>No confirmed events on this date.</p>'}`;}
function syncReportFilterOptions(){
  const fill=(id,values,allLabel)=>{const select=document.getElementById(id),old=select.value,unique=[...new Set(values.filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b)));select.innerHTML=`<option value="all">${allLabel}</option>`+unique.map(value=>`<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join("");if(unique.includes(old))select.value=old;};
  fill("reportEventType",events.map(item=>item.type),"All types");fill("reportVenueLocation",venues.map(item=>item.location),"All locations");fill("reportResourceType",resources.map(item=>item.type),"All types");fill("reportScheduleVenue",venues.map(item=>item.name),"All venues");
}
function reportSearchMatches(values){const term=searchInput.value.trim().toLowerCase();return !term||values.some(value=>String(value??"").toLowerCase().includes(term));}
function reportResourceNames(eventId){return allocations.filter(item=>String(item.eventId)===String(eventId)).map(item=>resources.find(resource=>String(resource.id)===String(item.resourceId))?.name||item.resourceName||"");}
function reportEventRows(){const from=document.getElementById("reportDateFrom").value,to=document.getElementById("reportDateTo").value,type=document.getElementById("reportEventType").value,status=document.getElementById("reportEventStatus").value;return events.filter(event=>(!from||event.date>=from)&&(!to||event.date<=to)&&(type==="all"||event.type===type)&&(status==="all"||event.status===status)&&reportSearchMatches([event.id,event.name,event.type,event.date,event.status,venues.find(v=>v.id===event.venueId)?.name,...reportResourceNames(event.id)]));}
function reportVenueRows(){const location=document.getElementById("reportVenueLocation").value,availability=document.getElementById("reportVenueAvailability").value;return venues.filter(venue=>{const relatedEvents=schedules.filter(schedule=>schedule.status!=="Cancelled").map(schedule=>events.find(event=>String(event.id)===String(schedule.eventId))).filter(event=>event&&event.venueId===venue.id);const searchable=[venue.name,venue.location,...relatedEvents.flatMap(event=>[event.name,...reportResourceNames(event.id)])];return (location==="all"||venue.location===location)&&(availability==="all"||venueAvailability(venue)===availability)&&reportSearchMatches(searchable);});}
function reportResourceRows(){const type=document.getElementById("reportResourceType").value,availability=document.getElementById("reportResourceAvailability").value;return resources.filter(resource=>{const linked=allocations.filter(item=>String(item.resourceId)===String(resource.id)).map(item=>events.find(event=>String(event.id)===String(item.eventId))).filter(Boolean);return (type==="all"||resource.type===type)&&(availability==="all"||resourceState(resource)===availability)&&reportSearchMatches([resource.name,resource.type,...linked.flatMap(event=>[event.name,venues.find(venue=>venue.id===event.venueId)?.name])]);});}
function scheduleConflictSummary(event,schedule){if(schedule.status==="Cancelled"||["Cancelled","Completed"].includes(event.status))return "None (inactive)";const conflicts=[],venue=(venues.find(item=>String(item.id)===String(event.venueId))||(event.venueName?{name:event.venueName,location:""}:null));if(venue&&bookingConflict(venue.id,event.date,event.startTime,event.endTime,event.id))conflicts.push(`Venue: ${venue.name}`);const active=allocations.filter(item=>String(item.eventId)===String(event.id)&&item.status==="Allocated");for(const resourceId of new Set(active.map(item=>String(item.resourceId)))){const items=active.filter(item=>String(item.resourceId)===resourceId),ownIds=items.map(item=>item.id),quantity=items.reduce((sum,item)=>sum+Number(item.quantity||0),0),used=peakAllocatedForSlot(resourceId,event.date,event.startTime,event.endTime,ownIds),resource=resources.find(item=>String(item.id)===resourceId);if(resource&&used+quantity>Number(resource.totalQuantity))conflicts.push(`Resource: ${resource.name} over-allocated`);}return conflicts.join("; ")||"None";}
function reportScheduleRows(){const date=document.getElementById("reportScheduleDate").value,venueName=document.getElementById("reportScheduleVenue").value;return schedules.map(schedule=>({schedule,event:events.find(event=>String(event.id)===String(schedule.eventId))})).filter(item=>item.event).filter(({schedule,event})=>{const venue=(venues.find(item=>String(item.id)===String(event.venueId))||(event.venueName?{name:event.venueName,location:""}:null));return (!date||event.date===date)&&(venueName==="all"||venue?.name===venueName)&&reportSearchMatches([event.name,event.type,event.date,venue?.name,venue?.location,schedule.status,...reportResourceNames(event.id)]);});}
function csvCell(value){let text=String(value??"");if(/^[\u0000-\u0020\uFEFF]*[=+\-@]/.test(text))text=`'${text}`;return `"${text.replace(/"/g,'""')}"`;}
function downloadReportCsv(name,headers,rows,filename=`eventsphere-${name}-report.csv`){const csv=[headers,...rows].map(row=>row.map(csvCell).join(",")).join("\r\n"),blob=new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),link=document.createElement("a");try{link.href=url;link.download=filename;document.body.appendChild(link);link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}}
function renderReports(){
  if(!document.getElementById("reportsView"))return;syncReportFilterOptions();
  const eventRows=reportEventRows(),venueRows=reportVenueRows(),resourceRows=reportResourceRows(),scheduleRows=reportScheduleRows();
  const venueFor=event=>(venues.find(item=>String(item.id)===String(event.venueId))||(event.venueName?{name:event.venueName,location:""}:null)),moneyCell=value=>`₹${money(value)}`;
  document.getElementById("reportEventsTable").innerHTML=eventRows.length?eventRows.map(event=>`<tr><td>${escapeHtml(event.id)}</td><td><strong>${escapeHtml(event.name)}</strong></td><td>${escapeHtml(event.type)}</td><td>${formatDate(event.date)}</td><td>${escapeHtml(event.startTime)}</td><td>${escapeHtml(event.endTime)}</td><td>${escapeHtml(venueFor(event)?.name||"—")}</td><td>${Number(event.attendees||0).toLocaleString("en-IN")}</td><td>${moneyCell(event.budget)}</td><td><span class="status ${statusClass(event.status)}">${escapeHtml(event.status)}</span></td></tr>`).join(""):'<tr><td colspan="10" class="empty-row">No events match the current report filters.</td></tr>';
  document.getElementById("reportVenuesTable").innerHTML=venueRows.length?venueRows.map(venue=>{const upcoming=schedules.filter(schedule=>schedule.status!=="Cancelled").map(schedule=>events.find(event=>String(event.id)===String(schedule.eventId))).filter(event=>event&&event.venueId===venue.id&&event.date>=dateToday()&&!['Cancelled','Completed'].includes(event.status));const bookings=upcoming.map(event=>`${formatDate(event.date)} ${event.startTime}–${event.endTime} · ${event.name}`).join("; ")||"None";return `<tr><td><strong>${escapeHtml(venue.name)}</strong></td><td>${escapeHtml(venue.location)}</td><td>${Number(venue.capacity).toLocaleString("en-IN")}</td><td>${moneyCell(venue.costPerDay)}</td><td><span class="status status-${venueAvailability(venue).toLowerCase()}">${venueAvailability(venue)}</span></td><td>${escapeHtml(bookings)}</td></tr>`;}).join(""):'<tr><td colspan="6" class="empty-row">No venues match the current report filters.</td></tr>';
  document.getElementById("reportResourcesTable").innerHTML=resourceRows.length?resourceRows.map(resource=>`<tr><td><strong>${escapeHtml(resource.name)}</strong></td><td>${escapeHtml(resource.type)}</td><td>${Number(resource.totalQuantity).toLocaleString("en-IN")}</td><td>${peakAllocated(resource.id).toLocaleString("en-IN")}</td><td>${resourceAvailable(resource).toLocaleString("en-IN")}</td><td><span class="status status-${resourceState(resource).toLowerCase().replace(" ","-")}">${resourceState(resource)}</span></td></tr>`).join(""):'<tr><td colspan="6" class="empty-row">No resources match the current report filters.</td></tr>';
  const scheduleViewRows=scheduleRows.map(({schedule,event})=>{const venue=venueFor(event),assigned=allocations.filter(item=>String(item.eventId)===String(event.id)&&item.status==="Allocated").map(item=>`${resources.find(resource=>String(resource.id)===String(item.resourceId))?.name||item.resourceName||"Resource"} × ${item.quantity}`).join(", ")||"None";return {schedule,event,venue,assigned,conflicts:scheduleConflictSummary(event,schedule)};});
  document.getElementById("reportSchedulesTable").innerHTML=scheduleViewRows.length?scheduleViewRows.map(({schedule,event,venue,assigned,conflicts})=>`<tr><td><strong>${escapeHtml(event.name)}</strong></td><td>${formatDate(event.date)}</td><td>${escapeHtml(event.startTime)}</td><td>${escapeHtml(event.endTime)}</td><td>${escapeHtml(venue?.name||"Venue removed")}</td><td>${escapeHtml(assigned)}</td><td><span class="status ${schedule.status==="Cancelled"?"status-cancelled":"status-active"}">${escapeHtml(schedule.status)}</span></td><td>${escapeHtml(conflicts)}</td></tr>`).join(""):'<tr><td colspan="8" class="empty-row">No schedules match the current report filters.</td></tr>';
  const plannedEvents=eventRows.filter(event=>["Planned","Active"].includes(event.status)),plannedBudget=plannedEvents.reduce((sum,event)=>sum+Number(event.budget||0),0),activeSchedules=scheduleRows.filter(({schedule,event})=>schedule.status!=="Cancelled"&&!['Cancelled','Completed'].includes(event.status)),venueEstimate=activeSchedules.reduce((sum,{event})=>sum+Number(venueFor(event)?.costPerDay||0),0);
  const budgetRows=eventRows.map(event=>{const schedule=scheduleForEvent(event.id),scheduled=Boolean(schedule&&schedule.status!=="Cancelled"&&!['Cancelled','Completed'].includes(event.status)),venueCost=scheduled?Number(venueFor(event)?.costPerDay||0):0;return {event,venueCost,scheduled};});
  document.getElementById("reportBudgetTable").innerHTML=budgetRows.length?budgetRows.map(({event,venueCost,scheduled})=>`<tr><td><strong>${escapeHtml(event.name)}</strong></td><td>${moneyCell(event.budget)}</td><td>${moneyCell(venueCost)}</td><td>${moneyCell(Number(event.budget||0)+venueCost)}</td><td>${scheduled?"Planned event budget + venue daily rate":"Event budget; venue estimate not scheduled"}</td></tr>`).join(""):'<tr><td colspan="5" class="empty-row">No budget records match the current report filters.</td></tr>';
  document.getElementById("reportPlannedBudget").textContent=moneyCell(plannedBudget);document.getElementById("reportVenueEstimate").textContent=moneyCell(venueEstimate);document.getElementById("reportScheduleCount").textContent=activeSchedules.length;document.getElementById("reportResourceTypeCount").textContent=new Set(resourceRows.map(item=>item.type)).size;
  document.getElementById("reportEventsSummary").textContent=`${eventRows.length} event${eventRows.length===1?"":"s"}`;document.getElementById("reportVenuesSummary").textContent=`${venueRows.length} venue${venueRows.length===1?"":"s"}`;document.getElementById("reportResourcesSummary").textContent=`${resourceRows.length} resource${resourceRows.length===1?"":"s"}`;document.getElementById("reportSchedulesSummary").textContent=`${scheduleViewRows.length} schedule${scheduleViewRows.length===1?"":"s"}`;document.getElementById("reportBudgetSummary").textContent=`Planned event budget: ${moneyCell(plannedBudget)} · Estimated venue costs: ${moneyCell(venueEstimate)}`;
  currentReportData={events:eventRows.map(event=>[event.id,event.name,event.type,event.date,event.startTime,event.endTime,venueFor(event)?.name||"",event.attendees,event.budget,event.status]),venues:venueRows.map(venue=>[venue.name,venue.location,venue.capacity,venue.costPerDay,venueAvailability(venue),schedules.filter(schedule=>schedule.status!=="Cancelled").map(schedule=>events.find(event=>String(event.id)===String(schedule.eventId))).filter(event=>event&&event.venueId===venue.id&&event.date>=dateToday()&&!['Cancelled','Completed'].includes(event.status)).map(event=>`${event.date} ${event.startTime}-${event.endTime}: ${event.name}`).join("; ")]),resources:resourceRows.map(resource=>[resource.name,resource.type,resource.totalQuantity,peakAllocated(resource.id),resourceAvailable(resource),resourceState(resource)]),schedules:scheduleViewRows.map(({schedule,event,venue,assigned,conflicts})=>[event.name,event.date,event.startTime,event.endTime,venue?.name||"Venue removed",assigned,schedule.status,conflicts]),budget:budgetRows.map(({event,venueCost,scheduled})=>[event.name,event.budget,venueCost,Number(event.budget||0)+venueCost,scheduled?"Planned event budget + venue daily rate":"Event budget; venue estimate not scheduled"])};
}
function clearReportFilters(){["reportDateFrom","reportDateTo","reportScheduleDate"].forEach(id=>document.getElementById(id).value="");searchInput.value="";["reportEventType","reportEventStatus","reportVenueLocation","reportVenueAvailability","reportResourceType","reportResourceAvailability","reportScheduleVenue"].forEach(id=>document.getElementById(id).value="all");renderReports();}
function filteredVenues() {
  const term = searchInput.value.trim().toLowerCase();
  const filter = document.getElementById("availabilityFilter").value;
  return venues.filter(venue => {
    const matchesText = [venue.id,venue.name,venue.location,venue.description].some(value => String(value ?? "").toLowerCase().includes(term));
    return matchesText && (filter === "all" || venueAvailability(venue).toLowerCase() === filter);
  });
}
function renderVenues() {
  const filtered = filteredVenues();
  const pages = Math.max(1,Math.ceil(filtered.length/venuePageSize));
  currentVenuePage = Math.min(currentVenuePage,pages);
  const start = (currentVenuePage-1)*venuePageSize;
  const shown = filtered.slice(start,start+venuePageSize);
  venueTableBody.innerHTML = "";
  if (!shown.length) venueTableBody.innerHTML = '<tr><td colspan="7" class="empty-row">No venues found. Adjust the search or add a venue.</td></tr>';
  else shown.forEach(venue => {
    const row = document.createElement("tr");
    const availability = venueAvailability(venue);
    row.innerHTML = `<td>${escapeHtml(venue.id)}</td><td><strong>${escapeHtml(venue.name)}</strong></td><td>${escapeHtml(venue.location)}</td><td>${Number(venue.capacity).toLocaleString("en-IN")}</td><td>₹${money(venue.costPerDay)}</td><td><span class="status status-${availability.toLowerCase()}">${availability}</span></td><td><div class="action-buttons"><button class="action-btn view-btn" data-venue-action="view" data-id="${escapeHtml(venue.id)}" title="View details" aria-label="View ${escapeHtml(venue.name)}"><i class="fa-regular fa-eye"></i></button><button class="action-btn edit-btn" data-venue-action="edit" data-id="${escapeHtml(venue.id)}" title="Edit venue" aria-label="Edit ${escapeHtml(venue.name)}"><i class="fa-solid fa-pen"></i></button><button class="action-btn delete-btn" data-venue-action="delete" data-id="${escapeHtml(venue.id)}" title="Delete venue" aria-label="Delete ${escapeHtml(venue.name)}"><i class="fa-solid fa-trash"></i></button></div></td>`;
    venueTableBody.appendChild(row);
  });
  document.getElementById("totalVenues").textContent = venues.length;
  document.getElementById("availableVenues").textContent = venues.filter(venue => venueAvailability(venue) === "Available").length;
  document.getElementById("bookedVenues").textContent = venues.filter(venue => venueAvailability(venue) === "Booked").length;
  document.getElementById("totalCapacity").textContent = venues.reduce((sum,venue) => sum + (Number(venue.capacity)||0),0).toLocaleString("en-IN");
  document.getElementById("venueTableSummary").textContent = filtered.length ? `Showing ${start+1} to ${Math.min(start+venuePageSize,filtered.length)} of ${filtered.length} venues` : "Showing 0 venues";
  document.getElementById("venuePageNumber").textContent = currentVenuePage;
  document.getElementById("prevVenuePage").disabled = currentVenuePage === 1;
  document.getElementById("nextVenuePage").disabled = currentVenuePage === pages;
  document.getElementById("prevVenuePage").style.opacity = currentVenuePage === 1 ? ".45" : "1";
  document.getElementById("nextVenuePage").style.opacity = currentVenuePage === pages ? ".45" : "1";
}
function filteredResources() {
  const term=searchInput.value.trim().toLowerCase();
  const type=document.getElementById("resourceTypeFilter").value;
  const availability=document.getElementById("resourceAvailabilityFilter").value;
  return resources.filter(resource=>{
    const matchesText=[resource.id,resource.name,resource.type,resource.description].some(value=>String(value??"").toLowerCase().includes(term));
    return matchesText&&(type==="all"||resource.type===type)&&(availability==="all"||resourceState(resource).toLowerCase().replace(" ","-")===availability);
  });
}
function renderResources() {
  syncResourceAvailability();
  const filtered=filteredResources();
  const pageSize=5,pages=Math.max(1,Math.ceil(filtered.length/pageSize));
  currentResourcePage=Math.min(currentResourcePage,pages);
  const start=(currentResourcePage-1)*pageSize,shown=filtered.slice(start,start+pageSize);
  resourceTableBody.innerHTML="";
  if(!shown.length)resourceTableBody.innerHTML='<tr><td colspan="8" class="empty-row">No resources found. Adjust the search or filters, or add a resource.</td></tr>';
  else shown.forEach(resource=>{
    const allocated=peakAllocated(resource.id),available=resourceAvailable(resource),state=resourceState(resource);
    const row=document.createElement("tr");
    row.innerHTML=`<td>${escapeHtml(resource.id)}</td><td><strong>${escapeHtml(resource.name)}</strong></td><td><span class="type-badge">${escapeHtml(resource.type)}</span></td><td>${Number(resource.totalQuantity).toLocaleString("en-IN")}</td><td>${allocated.toLocaleString("en-IN")}</td><td>${available.toLocaleString("en-IN")}</td><td><span class="status status-${state.toLowerCase().replace(" ","-")}">${state}</span></td><td><div class="action-buttons"><button class="action-btn view-btn" data-resource-action="view" data-id="${escapeHtml(resource.id)}" title="View resource" aria-label="View ${escapeHtml(resource.name)}"><i class="fa-regular fa-eye"></i></button><button class="action-btn edit-btn" data-resource-action="edit" data-id="${escapeHtml(resource.id)}" title="Edit resource" aria-label="Edit ${escapeHtml(resource.name)}"><i class="fa-solid fa-pen"></i></button><button class="action-btn delete-btn" data-resource-action="delete" data-id="${escapeHtml(resource.id)}" title="Delete resource" aria-label="Delete ${escapeHtml(resource.name)}"><i class="fa-solid fa-trash"></i></button></div></td>`;
    resourceTableBody.appendChild(row);
  });
  document.getElementById("totalResources").textContent=resources.length;
  document.getElementById("availableResources").textContent=resources.filter(item=>resourceState(item)==="Available").length;
  document.getElementById("inUseResources").textContent=resources.filter(item=>resourceState(item)==="In Use").length;
  document.getElementById("unavailableResources").textContent=resources.filter(item=>resourceState(item)==="Unavailable").length;
  document.getElementById("resourceTableSummary").textContent=filtered.length?`Showing ${start+1} to ${Math.min(start+pageSize,filtered.length)} of ${filtered.length} resources`:"Showing 0 resources";
  document.getElementById("resourcePageNumber").textContent=currentResourcePage;
  document.getElementById("prevResourcePage").disabled=currentResourcePage===1;
  document.getElementById("nextResourcePage").disabled=currentResourcePage===pages;
  document.getElementById("prevResourcePage").style.opacity=currentResourcePage===1?".45":"1";
  document.getElementById("nextResourcePage").style.opacity=currentResourcePage===pages?".45":"1";
  renderAllocationHistory();
}
function renderAllocationHistory() {
  const term=searchInput.value.trim().toLowerCase(),statusFilter=document.getElementById("allocationStatusFilter").value;
  const filtered=allocations.filter(allocation=>{
    const event=allocationEvent(allocation),resource=resources.find(item=>item.id===allocation.resourceId);
    const text=[event?.name,allocation.eventName,event?.id,resource?.name,allocation.resourceName,resource?.type,allocation.id].some(value=>String(value??"").toLowerCase().includes(term));
    return text&&(statusFilter==="all"||allocation.status===statusFilter);
  });
  allocationTableBody.innerHTML="";
  if(!filtered.length)allocationTableBody.innerHTML='<tr><td colspan="6" class="empty-row">No allocations yet. Select an event and resource above to create one.</td></tr>';
  else filtered.forEach(allocation=>{
    const event=allocationEvent(allocation),resource=resources.find(item=>item.id===allocation.resourceId);
    const row=document.createElement("tr");
    const schedule=allocation.date&&allocation.startTime&&allocation.endTime?`${formatDate(allocation.date)} · ${allocation.startTime}–${allocation.endTime}`:"Schedule unavailable";
    const actions=allocation.status==="Allocated"?`<button class="action-btn edit-btn" data-allocation-action="edit" data-id="${escapeHtml(allocation.id)}" title="Edit allocation" aria-label="Edit allocation"><i class="fa-solid fa-pen"></i></button><button class="action-btn cancel-allocation-btn" data-allocation-action="cancel" data-id="${escapeHtml(allocation.id)}" title="Cancel allocation" aria-label="Cancel allocation"><i class="fa-solid fa-ban"></i></button><button class="action-btn delete-btn" data-allocation-action="delete" data-id="${escapeHtml(allocation.id)}" title="Delete allocation record" aria-label="Delete allocation record"><i class="fa-solid fa-trash"></i></button>`:`<button class="action-btn delete-btn" data-allocation-action="delete" data-id="${escapeHtml(allocation.id)}" title="Delete allocation record" aria-label="Delete allocation record"><i class="fa-solid fa-trash"></i></button>`;
    row.innerHTML=`<td>${escapeHtml(event?.name||allocation.eventName||"Deleted event")} <small>${escapeHtml(event?.id??"")}</small></td><td>${escapeHtml(resource?.name||allocation.resourceName||"Deleted resource")}</td><td>${Number(allocation.quantity).toLocaleString("en-IN")}</td><td>${schedule}</td><td><span class="status ${allocation.status==="Allocated"?"status-active":"status-cancelled"}">${escapeHtml(allocation.status)}</span></td><td><div class="action-buttons">${actions}</div></td>`;
    allocationTableBody.appendChild(row);
  });
  document.getElementById("allocationTableSummary").textContent=filtered.length?`Showing ${filtered.length} allocation${filtered.length===1?"":"s"}`:"Showing 0 allocations";
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
async function financeApiRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body !== undefined && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  } catch (error) {
    throw new Error(`Could not reach the EventSphere backend at ${API_BASE_URL}. Start the backend and try again.`);
  }

  let payload;
  try {
    payload = await response.json();
  } catch (error) {
    throw new Error(`The backend returned an invalid response (${response.status}).`);
  }
  if (!response.ok) {
    const baseMessage = payload?.error?.message || `The backend request failed (${response.status}).`;
    const details = Array.isArray(payload?.error?.details)
      ? payload.error.details.map(detail => detail.message).filter(Boolean).join(" ")
      : "";
    const apiError = new Error([baseMessage, details].filter(Boolean).join(" "));
    apiError.status = response.status;
    apiError.code = payload?.error?.code;
    apiError.details = payload?.error?.details || [];
    throw apiError;
  }
  return payload;
}

function eventApiPayload(event) {
  const selectedVenue=venues.find(item=>String(item.id)===String(event.venueId));
  return {
    event_name:event.name,
    event_type:event.type,
    event_date:event.date,
    start_time:event.startTime,
    end_time:event.endTime,
    venue:selectedVenue?.name||event.venueName||"Unassigned",
    expected_attendees:Number(event.attendees)||0,
    status:["Planned","Active","Completed","Cancelled"].includes(event.status)?event.status:"Planned",
  };
}

function mapBackendEvent(event, previous) {
  const venue=venues.find(item=>String(item.name||"").toLowerCase()===String(event.venue||"").toLowerCase());
  return {
    ...(previous||{}),
    id:Number(event.id),
    name:event.event_name,
    type:event.event_type,
    date:event.event_date,
    startTime:event.start_time,
    endTime:event.end_time,
    venueId:venue?.id||"",
    venueName:event.venue&&event.venue!=="Unassigned"?event.venue:"",
    attendees:Number(event.expected_attendees),
    status:event.status||previous?.status||"Planned",
    budget:Number(previous?.budget)||0,
    description:previous?.description||"",
  };
}

async function loadEventsFromBackend() {
  try {
    const response=await financeApiRequest("/events");
    if(!Array.isArray(response.data))throw new Error("The backend returned an invalid event list.");
    const previousById=new Map(events.map(item=>[String(item.id),item]));
    backendEventIds=new Set(response.data.map(item=>String(item.id)));
    const backendEvents=response.data.map(item=>mapBackendEvent(item,previousById.get(String(item.id))));
    const localOnly=events.filter(item=>!backendEventIds.has(String(item.id)));
    events=[...backendEvents,...localOnly];
    nextId=Math.max(nextId,...events.map(item=>Number(item.id)||0))+1;
    render();
    return true;
  } catch(error) {
    showToast(error.message||"Events could not be refreshed from the backend.");
    return false;
  }
}

async function saveEventToBackend(event, id = null) {
  const body=JSON.stringify(eventApiPayload(event));
  if(id!==null){
    try{return (await financeApiRequest(`/events/${encodeURIComponent(id)}`,{method:"PUT",body})).data;}
    catch(error){if(error.status!==404)throw error;}
  }
  return (await financeApiRequest("/events",{method:"POST",body})).data;
}

async function loadBackendCatalogs() {
  try {
    const [venueResponse,resourceResponse,assignmentResponse]=await Promise.all([financeApiRequest("/venues"),financeApiRequest("/resources"),financeApiRequest("/resources/assignments")]);
    for(const row of venueResponse.data||[]){
      const existing=venues.find(item=>String(item.name||"").toLowerCase()===String(row.venue_name).toLowerCase());
      const mapped={...(existing||{}),id:existing?.id||`API-V${row.id}`,apiId:Number(row.id),name:row.venue_name,location:row.location||existing?.location||"",capacity:Number(row.capacity),availability:row.availability_status,costPerDay:Number(existing?.costPerDay)||0,description:existing?.description||""};
      if(existing)venues=venues.map(item=>item===existing?mapped:item);else venues.push(mapped);
    }
    for(const row of resourceResponse.data||[]){
      const existing=resources.find(item=>String(item.name||"").toLowerCase()===String(row.resource_name).toLowerCase());
      const mapped={...(existing||{}),id:existing?.id||`API-R${row.id}`,apiId:Number(row.id),name:row.resource_name,type:row.category,totalQuantity:Number(row.total_quantity),availableQuantity:Number(row.total_quantity),status:row.availability_status,description:existing?.description||""};
      if(existing)resources=resources.map(item=>item===existing?mapped:item);else resources.push(mapped);
    }
    backendAssignmentIds=new Set((assignmentResponse.data||[]).map(item=>String(item.assignment_id)));
    const backendAllocations=(assignmentResponse.data||[]).map(item=>{
      const resource=resources.find(entry=>Number(entry.apiId)===Number(item.resource_id));
      return {id:`API-A${item.assignment_id}`,eventId:Number(item.event_id),eventName:item.event_name,resourceId:resource?.id||`API-R${item.resource_id}`,resourceName:item.resource_name,quantity:Number(item.quantity),date:item.event_date,startTime:item.start_time,endTime:item.end_time,status:item.status==="Assigned"?"Allocated":"Cancelled"};
    });
    allocations=[...backendAllocations,...allocations.filter(item=>!String(item.id).startsWith("API-A"))];
    persistVenues();persistResources();render();
  }catch(error){console.warn("Backend venue and resource catalogs could not be refreshed:",error.message||error);}
}

function setFinanceMessage(id, message, type = "") {
  const element = document.getElementById(id);
  if (!element) return;
  element.textContent = message || "";
  element.classList.remove("error", "success");
  if (type) element.classList.add(type);
}

function financeCurrency(value, currency = "INR") {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(value));
  } catch (error) {
    return `${currency} ${Number(value).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
}

function dashboardCurrencyBreakdown(rows, amountField, currencyField, emptyCurrency = "INR") {
  const totals = new Map();
  rows.forEach(row => {
    const amount = Number(row?.[amountField]);
    if (!Number.isFinite(amount)) return;
    const currency = String(row?.[currencyField] || emptyCurrency).toUpperCase();
    totals.set(currency, (totals.get(currency) || 0) + amount);
  });
  if (!totals.size) totals.set(emptyCurrency, 0);
  return [...totals.entries()].map(([currency, amount]) => financeCurrency(amount, currency)).join(" · ");
}

function dashboardApprovalAmount(bucket) {
  const amounts = Object.entries(bucket?.amount_by_currency || {});
  return amounts.length ? amounts.map(([currency, amount]) => financeCurrency(amount, currency)).join(" · ") : financeCurrency(0, "INR");
}

function analyticsMoneyBreakdown(rows) {
  if (!Array.isArray(rows) || !rows.length) return financeCurrency(0, "INR");
  return rows.map(row => financeCurrency(row.amount, row.currency)).join(" · ");
}

function analyticsEmpty(message) {
  return `<p class="analytics-empty">${escapeHtml(message)}</p>`;
}

function renderAnalyticsCharts(analytics) {
  const eventChart = document.getElementById("analyticsEventChart");
  const attendeeChart = document.getElementById("analyticsAttendeeChart");
  const budgetChart = document.getElementById("analyticsBudgetChart");
  const categoryChart = document.getElementById("analyticsCategoryChart");
  const colors = { blue: "#0861ef", green: "#00a86b", purple: "#7028ec", orange: "#f47718" };
  const stats = analytics.event_statistics || { completed: 0, upcoming: 0 };
  const eventRows = [
    { label: "Completed", value: Number(stats.completed || 0), color: colors.purple },
    { label: "Upcoming", value: Number(stats.upcoming || 0), color: colors.blue },
  ];
  const maxEvents = Math.max(1, ...eventRows.map(row => row.value));
  eventChart.innerHTML = `<div class="analytics-bars">${eventRows.map(row => `<div class="analytics-bar-row"><span>${row.label}</span><div class="analytics-bar-track"><i style="width:${row.value / maxEvents * 100}%;background:${row.color}"></i></div><strong>${row.value.toLocaleString("en-IN")}</strong></div>`).join("")}</div>`;

  const registrations = analytics.attendee_registration_statistics || [];
  if (!registrations.length) attendeeChart.innerHTML = analyticsEmpty("No attendee registrations have been recorded yet.");
  else {
    const width = 600, height = 190, padX = 42, padY = 24;
    const max = Math.max(1, ...registrations.map(row => Number(row.total || 0)));
    const points = registrations.map((row, index) => {
      const x = registrations.length === 1 ? width / 2 : padX + index * (width - padX * 2) / (registrations.length - 1);
      const y = height - padY - Number(row.total || 0) / max * (height - padY * 2);
      return { x, y, row };
    });
    const path = points.map((point, index) => `${index ? "L" : "M"}${point.x},${point.y}`).join(" ");
    const labels = points.length > 8 ? points.filter((_, index) => index === 0 || index === points.length - 1 || index % Math.ceil(points.length / 6) === 0) : points;
    attendeeChart.innerHTML = `<svg class="analytics-line-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Attendee registrations by date"><line x1="${padX}" y1="${height - padY}" x2="${width - padX}" y2="${height - padY}" class="analytics-axis"/><path d="${path}" class="analytics-line"/>${points.map(point => `<circle cx="${point.x}" cy="${point.y}" r="4" class="analytics-point"><title>${escapeHtml(point.row.registration_date)}: ${Number(point.row.total).toLocaleString("en-IN")} registrations</title></circle>`).join("")}${labels.map(point => `<text x="${point.x}" y="${height - 5}" text-anchor="middle">${escapeHtml(String(point.row.registration_date).slice(5))}</text>`).join("")}</svg>`;
  }

  const budgets = (analytics.budget_utilization || []).filter(row => row.total_budget !== null && Number(row.total_budget) > 0);
  if (!budgets.length) budgetChart.innerHTML = analyticsEmpty("No event budgets have been assigned yet.");
  else {
    budgetChart.innerHTML = `<div class="analytics-bars analytics-budget-bars">${budgets.map(row => {
      const value = Number(row.budget_utilization_percentage || 0);
      return `<div class="analytics-budget-row"><div class="analytics-budget-label"><span>${escapeHtml(row.event_name || `Event ${row.event_id}`)}</span><strong>${value.toLocaleString("en-IN", { maximumFractionDigits: 1 })}%</strong></div><div class="analytics-bar-track"><i class="${value > 100 ? "is-over" : ""}" style="width:${Math.max(0, Math.min(100, value))}%"></i></div><small>${escapeHtml(financeCurrency(row.total_expenses, row.currency || "INR"))} / ${escapeHtml(financeCurrency(row.total_budget, row.currency || "INR"))}</small></div>`;
    }).join("")}</div>`;
  }

  const categories = analytics.event_category_distribution || [];
  if (!categories.length) categoryChart.innerHTML = analyticsEmpty("No events are available to group by category.");
  else {
    const maxCategory = Math.max(1, ...categories.map(row => Number(row.count || 0)));
    categoryChart.innerHTML = `<div class="analytics-bars">${categories.map(row => `<div class="analytics-bar-row"><span>${escapeHtml(row.category)}</span><div class="analytics-bar-track"><i style="width:${Number(row.count || 0) / maxCategory * 100}%;background:${colors.blue}"></i></div><strong>${Number(row.count || 0).toLocaleString("en-IN")}</strong></div>`).join("")}</div>`;
  }
}

function setAnalyticsChartsMessage(message) {
  ["analyticsEventChart", "analyticsAttendeeChart", "analyticsBudgetChart", "analyticsCategoryChart"].forEach(id => {
    document.getElementById(id).innerHTML = analyticsEmpty(message);
  });
}

function renderOrganizerDashboard() {
  const dataStatus = document.getElementById("dashboardDataStatus");
  const errorElement = document.getElementById("dashboardError");
  const metricIds = ["dashboardTotalEvents", "dashboardTotalAttendees", "dashboardCompletedEvents", "dashboardUpcomingEvents", "dashboardTotalBudget", "dashboardActualExpenses", "dashboardRemainingBudget", "dashboardSponsorshipRevenue"];
  const tableIds = ["dashboardBudgetRows", "dashboardSponsorshipRows", "dashboardEventRows"];
  if (organizerDashboardLoading) {
    dataStatus.textContent = "Loading live organizer data from the EventSphere backend…";
    errorElement.textContent = "";
    metricIds.forEach(id => { document.getElementById(id).textContent = "Loading…"; });
    tableIds.forEach(id => {
      const table = document.getElementById(id);
      const columns = id === "dashboardBudgetRows" ? 5 : id === "dashboardSponsorshipRows" ? 4 : 6;
      table.innerHTML = `<tr><td colspan="${columns}" class="dashboard-empty">Loading backend data…</td></tr>`;
    });
    document.getElementById("dashboardApprovalRows").innerHTML = '<article class="dashboard-empty">Loading approval summary…</article>';
    document.getElementById("dashboardPendingNote").textContent = "";
    setAnalyticsChartsMessage("Loading analytics from the EventSphere backend…");
    return;
  }
  if (organizerDashboardError || !organizerDashboardData) {
    const message = organizerDashboardError || "Organizer data is not available from the backend.";
    dataStatus.textContent = "Dashboard data unavailable";
    errorElement.textContent = message;
    metricIds.forEach(id => { document.getElementById(id).textContent = "—"; });
    tableIds.forEach(id => {
      const table = document.getElementById(id);
      const columns = id === "dashboardBudgetRows" ? 5 : id === "dashboardSponsorshipRows" ? 4 : 6;
      table.innerHTML = `<tr><td colspan="${columns}" class="dashboard-empty dashboard-error-cell">${escapeHtml(message)}</td></tr>`;
    });
    document.getElementById("dashboardApprovalRows").innerHTML = `<article class="dashboard-empty dashboard-error-cell">${escapeHtml(message)}</article>`;
    document.getElementById("dashboardPendingNote").textContent = "";
    setAnalyticsChartsMessage(message);
    return;
  }

  const { events, attendees, budgets, expenses, sponsorships, analytics } = organizerDashboardData;
  const today = dateToday();
  const upcoming = events.filter(event => String(event.event_date || "") >= today).length;
  const completed = events.length - upcoming;
  const activeAttendees = attendees.filter(attendee => attendee.status === "Active").length;
  const cancelledAttendees = attendees.length - activeAttendees;
  const budgetSummaries = new Map(expenses.budget_summaries.map(summary => [String(summary.event_id), summary]));
  const budgetsByEvent = new Map(budgets.map(budget => [String(budget.event_id), budget]));
  const budgetRows = [...events].sort((a, b) => String(a.event_name || "").localeCompare(String(b.event_name || "")));
  const expenseAmountRows = expenses.data.map(expense => ({ amount: expense.amount, currency: expense.budget_currency || "INR" }));
  const summary = analytics.summary;
  const totalBudget = analyticsMoneyBreakdown(summary.total_event_budget_by_currency);
  const totalExpenses = analyticsMoneyBreakdown(summary.total_recorded_expenses_by_currency);
  const remainingRows = expenses.budget_summaries.filter(summary => summary.total_budget !== null)
    .map(summary => ({ amount: summary.remaining_budget, currency: summary.currency || "INR" }));

  document.getElementById("dashboardDataStatus").textContent = `Updated from backend · ${events.length} event${events.length === 1 ? "" : "s"} · Refreshed ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
  document.getElementById("dashboardError").textContent = "";
  document.getElementById("dashboardTotalEvents").textContent = Number(summary.total_events).toLocaleString("en-IN");
  document.getElementById("dashboardCompletedEvents").textContent = Number(summary.completed_events).toLocaleString("en-IN");
  document.getElementById("dashboardUpcomingEvents").textContent = Number(summary.upcoming_events).toLocaleString("en-IN");
  document.getElementById("dashboardTotalAttendees").textContent = Number(summary.total_registered_attendees).toLocaleString("en-IN");
  document.getElementById("dashboardAttendeeBreakdown").textContent = `Active ${Number(summary.active_attendees).toLocaleString("en-IN")} · Cancelled ${Number(summary.cancelled_attendees).toLocaleString("en-IN")}`;
  document.getElementById("dashboardTotalBudget").textContent = totalBudget;
  document.getElementById("dashboardActualExpenses").textContent = totalExpenses;
  renderAnalyticsCharts(analytics);
  document.getElementById("dashboardRemainingBudget").textContent = dashboardCurrencyBreakdown(remainingRows, "amount", "currency");
  const sponsorshipReceived = Number(sponsorships.revenue_summary?.total_sponsorship_revenue_received || 0);
  const sponsorshipPledged = Number(sponsorships.revenue_summary?.total_pledged_amount || 0);
  document.getElementById("dashboardSponsorshipRevenue").textContent = financeCurrency(sponsorshipReceived, "INR");
  document.getElementById("dashboardPledgedAmount").textContent = `Pledged ${financeCurrency(sponsorshipPledged, "INR")}`;

  const budgetTable = document.getElementById("dashboardBudgetRows");
  budgetTable.replaceChildren();
  if (!budgetRows.length) {
    budgetTable.innerHTML = '<tr><td colspan="5" class="dashboard-empty">No backend events or budgets have been recorded yet.</td></tr>';
  } else budgetRows.forEach(event => {
    const budget = budgetsByEvent.get(String(event.id));
    const summary = budgetSummaries.get(String(event.id));
    const currency = budget?.currency || summary?.currency || "INR";
    const actual = Number(summary?.total_expenses || 0);
    const remaining = budget ? summary?.remaining_budget : null;
    const utilization = summary?.budget_utilization_percentage;
    const percentage = utilization !== null && utilization !== undefined && Number.isFinite(Number(utilization)) ? Number(utilization) : null;
    const row = document.createElement("tr");
    row.innerHTML = `<td><strong>${escapeHtml(event.event_name || `Event ${event.id}`)}</strong><small class="dashboard-cell-note">${escapeHtml(formatDate(event.event_date))}</small></td><td>${budget ? escapeHtml(financeCurrency(budget.total_budget, currency)) : '<span class="dashboard-no-budget">No budget</span>'}</td><td>${escapeHtml(financeCurrency(actual, currency))}</td><td>${remaining === null || remaining === undefined ? '<span class="dashboard-no-budget">No budget</span>' : `<span class="${summary?.over_budget ? "dashboard-over-budget-text" : ""}">${escapeHtml(financeCurrency(remaining, currency))}</span>`}${summary?.over_budget ? '<small class="dashboard-cell-note dashboard-over-budget-text">Over budget</small>' : ""}</td><td>${percentage === null ? '<span class="dashboard-no-budget">No budget</span>' : `<div class="dashboard-utilization"><div class="dashboard-utilization-track"><span class="${summary?.over_budget ? "is-over" : ""}" style="width:${Math.max(0, Math.min(100, percentage))}%"></span></div><strong class="${summary?.over_budget ? "dashboard-over-budget-text" : ""}">${percentage.toLocaleString("en-IN", { maximumFractionDigits: 1 })}%</strong></div>`}</td>`;
    budgetTable.appendChild(row);
  });

  const sponsorshipTable = document.getElementById("dashboardSponsorshipRows");
  sponsorshipTable.replaceChildren();
  const sponsorSummaries = [...sponsorships.event_summaries].sort((a, b) => String(a.event_name || "").localeCompare(String(b.event_name || "")));
  if (!sponsorSummaries.length) sponsorshipTable.innerHTML = '<tr><td colspan="4" class="dashboard-empty">No sponsorship revenue has been recorded.</td></tr>';
  else sponsorSummaries.forEach(summary => {
    const sponsorsForEvent = sponsorships.data.filter(sponsor => String(sponsor.event_id) === String(summary.event_id));
    const sponsorNames = sponsorsForEvent.length
      ? sponsorsForEvent.slice(0, 3).map(sponsor => `${sponsor.sponsor_name} (${sponsor.payment_status})`).join(", ") + (sponsorsForEvent.length > 3 ? ` +${sponsorsForEvent.length - 3}` : "")
      : "No sponsors";
    const row = document.createElement("tr");
    row.innerHTML = `<td><strong>${escapeHtml(summary.event_name)}</strong></td><td>${escapeHtml(financeCurrency(summary.total_sponsorship_revenue_received, "INR"))}</td><td>${escapeHtml(financeCurrency(summary.total_pledged_amount, "INR"))}</td><td class="dashboard-sponsor-list">${escapeHtml(sponsorNames)}</td>`;
    sponsorshipTable.appendChild(row);
  });

  const approval = expenses.approval_summary || {};
  const approvalBuckets = [
    ["Pending", approval.pending, "approval-pending"],
    ["Approved", approval.approved, "approval-approved"],
    ["Rejected", approval.rejected, "approval-rejected"],
  ];
  document.getElementById("dashboardApprovalRows").innerHTML = approvalBuckets.map(([label, bucket, className]) =>
    `<article class="dashboard-approval-card ${className}"><span>${label}</span><strong>${Number(bucket?.count || 0).toLocaleString("en-IN")}</strong><small>${escapeHtml(dashboardApprovalAmount(bucket))}</small></article>`).join("");
  document.getElementById("dashboardPendingNote").textContent = `${Number(approval.pending?.count || 0)} pending request${Number(approval.pending?.count || 0) === 1 ? "" : "s"} · ${dashboardApprovalAmount(approval.pending)} pending · ${dashboardApprovalAmount(approval.approved)} approved`;

  const attendeesByEvent = new Map();
  attendees.forEach(attendee => {
    const key = String(attendee.event_id);
    const bucket = attendeesByEvent.get(key) || { total: 0, active: 0 };
    bucket.total += 1;
    if (attendee.status === "Active") bucket.active += 1;
    attendeesByEvent.set(key, bucket);
  });
  const eventTable = document.getElementById("dashboardEventRows");
  eventTable.replaceChildren();
  if (!events.length) eventTable.innerHTML = '<tr><td colspan="6" class="dashboard-empty">No events have been created in the backend yet.</td></tr>';
  else events.forEach(event => {
    const counts = attendeesByEvent.get(String(event.id)) || { total: 0, active: 0 };
    const schedule = [event.start_time, event.end_time].filter(Boolean).join(" – ") || "Time not set";
    const status = String(event.event_date || "") >= today ? "Upcoming" : "Completed";
    const row = document.createElement("tr");
    row.innerHTML = `<td><strong>${escapeHtml(event.event_name)}</strong></td><td>${escapeHtml(formatDate(event.event_date))}</td><td>${escapeHtml(schedule)}</td><td><span class="status ${status === "Upcoming" ? "status-planned" : "status-completed"}">${status}</span></td><td>${counts.total.toLocaleString("en-IN")}</td><td>${counts.active.toLocaleString("en-IN")}</td>`;
    eventTable.appendChild(row);
  });
}

function resourceUtilizationQuery(){const from=document.getElementById("resourceUtilFrom").value,to=document.getElementById("resourceUtilTo").value;const params=new URLSearchParams();if(from)params.set("from",from);if(to)params.set("to",to);return {query:params.toString()?`?${params.toString()}`:"",from,to};}
function setResourceUtilizationMessage(message,error=false){document.getElementById("resourceUtilizationStatus").textContent=error?"Utilization data unavailable":message;document.getElementById("resourceUtilizationError").textContent=error?message:"";}
function renderResourceUtilBarChart(id,rows,{percentage=false,empty="No matching records for this date range."}={}){const host=document.getElementById(id);if(!rows.length){host.innerHTML=`<p class="analytics-empty">${escapeHtml(empty)}</p>`;return;}const max=percentage?100:Math.max(1,...rows.map(row=>Number(row.value)||0));host.innerHTML=`<div class="analytics-bars">${rows.slice(0,16).map(row=>{const value=Number(row.value)||0,width=Math.max(0,Math.min(100,max?value/max*100:0));return `<div class="analytics-bar-row"><span title="${escapeHtml(row.label)}">${escapeHtml(row.label)}</span><div class="analytics-bar-track"><i class="${percentage&&value>100?"is-over":""}" style="width:${width}%"></i></div><strong>${escapeHtml(`${value.toLocaleString("en-IN",{maximumFractionDigits:1})}${percentage?"%":""}`)}</strong></div>`;}).join("")}</div>`;}
function renderResourceUtilizationDashboard(){
  const ids=["utilTotalVenues","utilAvailableVenues","utilTotalResources","utilAvailableResources","utilUnusedResources","utilConflictingResources"];
  if(resourceUtilizationLoading){ids.forEach(id=>document.getElementById(id).textContent="…");["venueUtilizationChart","equipmentUtilizationChart","resourceAvailabilityChart","eventResourceUtilizationChart"].forEach(id=>document.getElementById(id).innerHTML='<p class="analytics-empty">Loading utilization data…</p>');document.getElementById("resourceUtilAttentionRows").innerHTML='<tr><td colspan="6" class="empty-row">Loading utilization records…</td></tr>';document.getElementById("resourceUtilAttentionSummary").textContent="Loading records…";document.getElementById("resourceUtilRecommendations").innerHTML='<p class="resource-util-dashboard-empty">Loading event recommendations…</p>';return;}
  if(resourceUtilizationError){ids.forEach(id=>document.getElementById(id).textContent="—");["venueUtilizationChart","equipmentUtilizationChart","resourceAvailabilityChart","eventResourceUtilizationChart"].forEach(id=>document.getElementById(id).innerHTML=`<p class="analytics-empty">${escapeHtml(resourceUtilizationError)}</p>`);document.getElementById("resourceUtilAttentionRows").innerHTML=`<tr><td colspan="6" class="empty-row">${escapeHtml(resourceUtilizationError)}</td></tr>`;document.getElementById("resourceUtilAttentionSummary").textContent="Unable to load records";document.getElementById("resourceUtilRecommendations").innerHTML=`<p class="resource-util-dashboard-empty">${escapeHtml(resourceUtilizationError)}</p>`;setResourceUtilizationMessage(resourceUtilizationError,true);return;}
  const {venues,resources,assignments,events}=resourceUtilizationData;
  const selectedEventId=document.getElementById("resourceUtilEventFilter").value;
  const selectedEvent=events.find(event=>String(event.id)===String(selectedEventId));
  document.getElementById("utilTotalVenues").textContent=venues.length.toLocaleString("en-IN");
  document.getElementById("utilAvailableVenues").textContent=venues.filter(venue=>venue.available).length.toLocaleString("en-IN");
  document.getElementById("utilTotalResources").textContent=resources.length.toLocaleString("en-IN");
  document.getElementById("utilAvailableResources").textContent=resources.filter(resource=>resource.available).length.toLocaleString("en-IN");
  document.getElementById("utilUnusedResources").textContent=resources.filter(resource=>resource.unused).length.toLocaleString("en-IN");
  document.getElementById("utilConflictingResources").textContent=resources.filter(resource=>resource.overbooked).length.toLocaleString("en-IN");
  const selectedVenueNames=selectedEvent?[String(selectedEvent.venue||"").toLowerCase()]:null;
  const venueChartRows=venues.filter(venue=>!selectedVenueNames||selectedVenueNames.includes(venue.venue_name.toLowerCase())).map(venue=>({label:venue.venue_name,value:Number(venue.utilizationPercent)||0}));
  renderResourceUtilBarChart("venueUtilizationChart",venueChartRows,{percentage:true,empty:"No registered venues match this event and date range."});
  const resourceChartRows=resources.map(resource=>({label:resource.resource_name,value:Number(resource.utilizationPercent)||0}));
  renderResourceUtilBarChart("equipmentUtilizationChart",resourceChartRows,{percentage:true,empty:"No backend resources are registered."});
  const activeAssignments=assignments.filter(assignment=>assignment.status==="Assigned"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(String(assignment.start_time||""))&&/^([01]\d|2[0-3]):[0-5]\d$/.test(String(assignment.end_time||""))&&assignment.end_time>assignment.start_time&&(!selectedEventId||selectedEventId==="all"||String(assignment.event_id)===String(selectedEventId)));
  const assignedResourceIds=new Set(activeAssignments.map(assignment=>String(assignment.resource_id)));
  const availableCount=resources.filter(resource=>resource.available).length,assignedCount=resources.filter(resource=>assignedResourceIds.has(String(resource.id))).length;
  renderResourceUtilBarChart("resourceAvailabilityChart",[{label:"Available resources",value:availableCount},{label:"Assigned resources",value:assignedCount}],{empty:"No backend resources are registered."});
  const resourceById=new Map(resources.map(resource=>[String(resource.id),resource]));
  const eventResourceGroups=new Map();
  activeAssignments.forEach(assignment=>{const key=`${assignment.event_id}:${assignment.resource_id}`;if(!eventResourceGroups.has(key))eventResourceGroups.set(key,[]);eventResourceGroups.get(key).push(assignment);});
  const eventRows=[...eventResourceGroups.values()].map(rows=>{const resource=resourceById.get(String(rows[0].resource_id));if(!resource||!resource.total_quantity)return null;const starts=[...new Set(rows.map(row=>String(row.start_time||"00:00")))].sort();const peak=Math.max(0,...starts.map(start=>rows.filter(row=>String(row.start_time||"00:00")<=start&&String(row.end_time||"")>start).reduce((sum,row)=>sum+Number(row.quantity||0),0)));return {label:`${rows[0].event_name} · ${resource.resource_name}`,value:Number((peak/Number(resource.total_quantity)*100).toFixed(1)),date:rows[0].event_date,eventName:rows[0].event_name};}).filter(Boolean).sort((a,b)=>String(a.date).localeCompare(String(b.date))||a.label.localeCompare(b.label));
  renderResourceUtilBarChart("eventResourceUtilizationChart",eventRows,{percentage:true,empty:"No active resource assignments match the selected filters."});
  const attention=resources.filter(resource=>resource.availability_status==="Unavailable"||resource.unused||resource.overbooked||resource.fullyUtilized).filter(resource=>!selectedEventId||selectedEventId==="all"||resource.availability_status==="Unavailable"||resource.unused||resource.assignments.some(assignment=>String(assignment.event_id)===String(selectedEventId)));
  document.getElementById("resourceUtilAttentionRows").innerHTML=attention.length?attention.map(resource=>{const state=resource.overbooked?"Conflicting":resource.availability_status==="Unavailable"?"Unavailable":resource.unused?"Unused":resource.fullyUtilized?"Fully utilized":"Available";const reason=resource.overbooked?resource.conflicts.map(conflict=>`${conflict.date} ${conflict.startTime}–${conflict.endTime}: ${conflict.assignedQuantity}/${conflict.totalQuantity} assigned`).join("; "):resource.availability_status==="Unavailable"?"Marked unavailable in inventory.":resource.unused?"No active assignments in the selected date range.":resource.fullyUtilized?"All inventory is assigned at peak usage.":"No issue reported.";const related=resource.assignments.filter(item=>!selectedEventId||selectedEventId==="all"||String(item.event_id)===String(selectedEventId)).map(item=>`${item.event_name} · ${formatDate(item.event_date)}`).filter((value,index,array)=>array.indexOf(value)===index).join(", ")||"—";return `<tr><td><strong>${escapeHtml(resource.resource_name)}</strong></td><td>${escapeHtml(resource.category)}</td><td><span class="optimization-tag ${state==="Available"?"":"warning"}">${state}</span></td><td>${Number(resource.peakAssignedQuantity).toLocaleString("en-IN")} / ${Number(resource.total_quantity).toLocaleString("en-IN")}</td><td>${escapeHtml(related)}</td><td>${escapeHtml(reason)}</td></tr>`;}).join(""):'<tr><td colspan="6" class="empty-row">No unavailable, unused, or conflicting resources match these filters.</td></tr>';
  document.getElementById("resourceUtilAttentionSummary").textContent=`${attention.length} resource${attention.length===1?"":"s"} flagged`;
  const recommendationHost=document.getElementById("resourceUtilRecommendations");
  if(resourceUtilizationRecommendationError){recommendationHost.innerHTML=`<p class="resource-util-dashboard-empty">${escapeHtml(resourceUtilizationRecommendationError)}</p>`;document.getElementById("utilRecommendationSubtitle").textContent="Recommendations unavailable.";}
  else if(!selectedEvent){recommendationHost.innerHTML='<p class="resource-util-dashboard-empty">Select an event to see venue and resource availability recommendations.</p>';document.getElementById("utilRecommendationSubtitle").textContent="Choose an event to review current availability.";}
  else if(!resourceUtilizationRecommendations){recommendationHost.innerHTML='<p class="resource-util-dashboard-empty">Loading recommendations…</p>';document.getElementById("utilRecommendationSubtitle").textContent=`For ${selectedEvent.event_name}`;}
  else{const data=resourceUtilizationRecommendations;document.getElementById("utilRecommendationSubtitle").textContent=`For ${selectedEvent.event_name} · ${formatDate(data.schedule.date)} · ${data.schedule.start_time}–${data.schedule.end_time}`;const venueCards=data.venueRecommendations.map(venue=>`<article class="resource-util-recommendation"><strong>${escapeHtml(venue.venue_name)} · capacity ${Number(venue.capacity).toLocaleString("en-IN")}</strong><span class="resource-util-state ${venue.recommended?"":"warning"}">${venue.recommended?"Suitable":"Not suitable"}</span><small>${escapeHtml(venue.location||"Location not set")}</small><p>${escapeHtml(venue.reason)}</p></article>`);const resourceCards=data.resourceRecommendations.map(resource=>{const state=resource.overbooked?"Conflicting":resource.availability_status==="Unavailable"?"Unavailable":resource.fullyUtilized?"Fully utilized":resource.unused?"Unused":resource.available?"Available":"Unavailable";return `<article class="resource-util-recommendation"><strong>${escapeHtml(resource.resource_name)}</strong><span class="resource-util-state ${resource.recommended?"":resource.available?"":"warning"}">${state}</span><small>${escapeHtml(resource.category)} · ${resource.availableQuantity} of ${resource.total_quantity} available</small><p>${escapeHtml(resource.reason)}</p></article>`;});recommendationHost.innerHTML=[...venueCards,...resourceCards].join("")||'<p class="resource-util-dashboard-empty">No venue or resource records are registered in the backend.</p>';}
  const {from,to}=resourceUtilizationQuery();setResourceUtilizationMessage(`Backend data · ${venues.length} venues · ${resources.length} resources${from||to?` · ${from||"start"} to ${to||"today"}`:""}`);
}
async function loadResourceUtilizationDashboard(){
  const requestId=++resourceUtilizationRequestId,{query,from,to}=resourceUtilizationQuery();
  if(from&&to&&from>to){resourceUtilizationError="Start date must be on or before end date.";resourceUtilizationLoading=false;renderResourceUtilizationDashboard();return;}
  resourceUtilizationLoading=true;resourceUtilizationError="";resourceUtilizationRecommendationError="";resourceUtilizationRecommendations=null;renderResourceUtilizationDashboard();
  try{
    const [venueResponse,resourceResponse,assignmentResponse,eventResponse]=await Promise.all([financeApiRequest(`/venues/utilization${query}`),financeApiRequest(`/resources/utilization${query}`),financeApiRequest(`/resources/assignments${query}`),financeApiRequest("/events")]);
    if(requestId!==resourceUtilizationRequestId)return;
    resourceUtilizationData={venues:venueResponse.data||[],resources:resourceResponse.data||[],assignments:assignmentResponse.data||[],events:eventResponse.data||[]};
    const eventSelect=document.getElementById("resourceUtilEventFilter"),oldEvent=eventSelect.value;
    eventSelect.innerHTML='<option value="all">All events</option>'+resourceUtilizationData.events.map(event=>`<option value="${escapeHtml(event.id)}">${escapeHtml(event.event_name)} · ${escapeHtml(formatDate(event.event_date))}</option>`).join("");
    if(resourceUtilizationData.events.some(event=>String(event.id)===String(oldEvent)))eventSelect.value=oldEvent;
    resourceUtilizationError="";
    const selectedEvent=resourceUtilizationData.events.find(event=>String(event.id)===String(eventSelect.value));
    if(selectedEvent){
      if(!validDateString(selectedEvent.event_date)||!selectedEvent.start_time||!selectedEvent.end_time){resourceUtilizationRecommendationError="This event has no complete date and time in the backend, so recommendations cannot be calculated.";}
      else{try{const response=await financeApiRequest("/optimization/recommendations",{method:"POST",body:JSON.stringify({event_id:Number(selectedEvent.id),date:selectedEvent.event_date,start_time:selectedEvent.start_time,end_time:selectedEvent.end_time,expected_attendees:Number(selectedEvent.expected_attendees)||0,requirements:[]})});if(requestId!==resourceUtilizationRequestId)return;resourceUtilizationRecommendations=response.data;}catch(error){resourceUtilizationRecommendationError=error.message||"Could not load recommendations for the selected event.";}}
    }
  }catch(error){if(requestId!==resourceUtilizationRequestId)return;resourceUtilizationError=error.message||"Could not load utilization data from the backend.";resourceUtilizationData={venues:[],resources:[],assignments:[],events:[]};resourceUtilizationRecommendationError=resourceUtilizationError;}
  finally{if(requestId===resourceUtilizationRequestId){resourceUtilizationLoading=false;renderResourceUtilizationDashboard();}}
}
function onResourceUtilizationFiltersChanged(){clearTimeout(resourceUtilizationDebounce);resourceUtilizationDebounce=setTimeout(()=>void loadResourceUtilizationDashboard(),180);}

async function loadOrganizerDashboard() {
  const requestId = ++organizerDashboardRequestId;
  organizerDashboardLoading = true;
  organizerDashboardError = "";
  renderOrganizerDashboard();
  try {
    const [analyticsResponse, eventResponse, attendeeResponse, budgetResponse, expenseResponse, sponsorshipResponse] = await Promise.all([
      financeApiRequest("/analytics/dashboard"),
      financeApiRequest("/events"),
      financeApiRequest("/attendees"),
      financeApiRequest("/budgets"),
      financeApiRequest("/expenses"),
      financeApiRequest("/sponsorships"),
    ]);
    const analytics = analyticsResponse.data;
    if (!analytics?.summary || !analytics.event_statistics
      || !Array.isArray(analytics.attendee_registration_statistics)
      || !Array.isArray(analytics.budget_utilization)
      || !Array.isArray(analytics.event_category_distribution)
      || !Array.isArray(analytics.summary.total_event_budget_by_currency)
      || !Array.isArray(analytics.summary.total_recorded_expenses_by_currency)
      || !Array.isArray(eventResponse.data) || !Array.isArray(attendeeResponse.data)
      || !Array.isArray(budgetResponse.data) || !Array.isArray(expenseResponse.data)
      || !Array.isArray(expenseResponse.budget_summaries) || !expenseResponse.approval_summary
      || !Array.isArray(sponsorshipResponse.data) || !Array.isArray(sponsorshipResponse.event_summaries)
      || !sponsorshipResponse.revenue_summary) {
      throw new Error("The backend returned incomplete organizer dashboard data.");
    }
    if (requestId !== organizerDashboardRequestId) return;
    organizerDashboardData = {
      events: eventResponse.data,
      attendees: attendeeResponse.data,
      budgets: budgetResponse.data,
      expenses: expenseResponse,
      sponsorships: sponsorshipResponse,
      analytics,
    };
  } catch (error) {
    if (requestId !== organizerDashboardRequestId) return;
    organizerDashboardData = null;
    organizerDashboardError = error.message || "Organizer dashboard data could not be loaded from the backend.";
  } finally {
    if (requestId === organizerDashboardRequestId) {
      organizerDashboardLoading = false;
      renderOrganizerDashboard();
    }
  }
}

let operationalForecastRequestId = 0;
let operationalForecastLoading = false;
function forecastToday() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`;
}
function forecastMoney(value, currency) {
  try { return new Intl.NumberFormat("en-IN", { style:"currency", currency, maximumFractionDigits:0 }).format(value); }
  catch { return `${currency} ${Number(value).toLocaleString("en-IN", { maximumFractionDigits:0 })}`; }
}
function estimateOperationalBudget(event, estimatedAttendees, allEvents, budgets) {
  const comparable = budgets.filter(budget => {
    const prior = allEvents.find(item => String(item.id) === String(budget.event_id));
    return prior && prior.event_type === event.event_type && prior.event_date < forecastToday()
      && prior.status === "Completed"
      && Number(prior.expected_attendees) > 0 && Number(budget.total_budget) > 0;
  });
  const byCurrency = new Map();
  comparable.forEach(item => { const list=byCurrency.get(item.currency)||[]; list.push(item); byCurrency.set(item.currency,list); });
  const eligible = [...byCurrency.entries()].filter(([, rows]) => rows.length >= 3).sort((a,b)=>b[1].length-a[1].length)[0];
  if (!eligible) return { amount:null, currency:null, historyCount:comparable.length, limitation:"Insufficient data for forecasting: at least 3 past same-category events with budgets and expected attendee counts in one currency are required." };
  const [currency, history] = eligible;
  const costPerAttendee = history.reduce((sum,budget)=>{
    const prior=allEvents.find(item=>String(item.id)===String(budget.event_id));
    return sum+Number(budget.total_budget)/Number(prior.expected_attendees);
  },0)/history.length;
  return { amount:Math.round(costPerAttendee*estimatedAttendees*100)/100, currency, historyCount:history.length, limitation:null };
}
function renderOperationalForecastDashboard(data, error="") {
  const status=document.getElementById("operationalForecastStatus"), errorNode=document.getElementById("operationalForecastError");
  const refresh=document.getElementById("refreshOperationalForecast");
  refresh.disabled=operationalForecastLoading;
  status.textContent=operationalForecastLoading?"Loading live event, registration, budget and availability data…":error?"Forecast data could not be fully loaded":"Forecasts use current EventSphere records.";
  errorNode.textContent=error;
  if (!data) { ["forecastAttendeeTotal","forecastVenueOptions","forecastEquipmentEstimates","forecastBudgetEstimate"].forEach(id=>document.getElementById(id).textContent=operationalForecastLoading?"Loading…":"—"); return; }
  const forecasts=data.forecasts;
  const available=forecasts.filter(item=>item.result);
  const attendeeTotal=available.reduce((sum,item)=>sum+(Number(item.result.attendance_forecast?.estimated_attendees)||0),0);
  const venueOptions=available.reduce((sum,item)=>sum+(item.result.venue_capacity_requirement?.venue_recommendations||[]).filter(venue=>venue.recommended).length,0);
  const equipment=available.flatMap(item=>item.result.resource_requirement_forecast?.recommendations||[]).filter(resource=>Number(resource.estimated_required_quantity)>0);
  const budgetTotals=new Map();
  available.forEach(item=>{const budget=item.budgetEstimate;if(budget.amount!==null)budgetTotals.set(budget.currency,(budgetTotals.get(budget.currency)||0)+budget.amount);});
  document.getElementById("forecastAttendeeTotal").textContent=available.length?attendeeTotal.toLocaleString("en-IN"):"—";
  document.getElementById("forecastAttendeeNote").textContent=available.length?`${available.length} event${available.length===1?"":"s"} with an estimate`:"Insufficient data for forecasting";
  document.getElementById("forecastVenueOptions").textContent=available.length?venueOptions.toLocaleString("en-IN"):"—";
  document.getElementById("forecastEquipmentEstimates").textContent=equipment.length.toLocaleString("en-IN");
  document.getElementById("forecastEquipmentNote").textContent=equipment.length?`${equipment.length} event-resource estimates supported by history`:"Insufficient assignment history for quantity estimates";
  document.getElementById("forecastBudgetEstimate").textContent=budgetTotals.size?[...budgetTotals].map(([currency,amount])=>forecastMoney(amount,currency)).join(" · "):"Insufficient data";
  document.getElementById("forecastBudgetNote").textContent=budgetTotals.size?"Estimated from past same-category event budgets":"Insufficient same-category budget history";

  const historical=(data.analytics?.attendee_registration_statistics||[]).slice(-7).map(row=>({label:row.registration_date,value:Number(row.total)||0,kind:"Historical registrations"}));
  const future=available.slice(0,7).map(item=>({label:item.event.event_name,value:Number(item.result.attendance_forecast?.estimated_attendees)||0,kind:"Forecast"}));
  const chart=document.getElementById("forecastAttendanceChart"), points=[...historical,...future], max=Math.max(1,...points.map(point=>point.value));
  chart.innerHTML=points.length?`<div class="forecast-bars">${points.map(point=>`<div class="forecast-bar-row"><span title="${escapeHtml(point.label)}">${escapeHtml(point.label)}</span><div class="forecast-bar-track"><i class="${point.kind==="Forecast"?"forecast-future":""}" style="width:${Math.max(2,point.value/max*100)}%"></i></div><strong>${point.value.toLocaleString("en-IN")}</strong></div>`).join("")}<div class="forecast-legend"><span><i></i> Historical registrations by registration date</span><span><i class="legend-future"></i> Upcoming estimate</span></div></div>`:'<p class="analytics-empty">No registration history or upcoming event forecasts are available.</p>';

  const insights=[];
  if(!data.upcoming.length)insights.push("There are no upcoming planned or active events to forecast.");
  else if(!available.length)insights.push("Insufficient data for forecasting. Check that upcoming events have valid dates and schedules.");
  else {
    insights.push(`${available.length} upcoming event${available.length===1?"":"s"} returned an attendee estimate from category history or the event's expected-attendee baseline.`);
    const conflicts=available.flatMap(item=>item.result.venue_capacity_requirement?.venue_recommendations||[]).filter(venue=>!venue.recommended).length;
    if(conflicts)insights.push(`${conflicts} venue option${conflicts===1?"":"s"} were excluded due to capacity, availability or schedule conflicts.`);
    if(equipment.length)insights.push(`${equipment.length} equipment quantities have enough same-category assignment history to estimate.`);
    else insights.push("Equipment demand is not estimated because assignment history does not meet the minimum evidence threshold.");
    const limited=available.filter(item=>item.result.attendance_forecast?.confidence==="insufficient_historical_data").length;
    if(limited)insights.push(`${limited} attendee forecast${limited===1?"":"s"} use the event's expected count as a baseline because historical records are insufficient.`);
  }
  if(!data.analytics?.attendee_registration_statistics?.length)insights.push("No attendee registration history is recorded yet.");
  document.getElementById("forecastInsights").innerHTML=insights.map(text=>`<li>${escapeHtml(text)}</li>`).join("");

  const demandRows=document.getElementById("forecastDemandRows");
  demandRows.innerHTML=available.length?available.map(item=>{
    const result=item.result,venueRows=(result.venue_capacity_requirement?.venue_recommendations||[]),venues=venueRows.filter(venue=>venue.recommended).map(venue=>`${venue.venue_name} — ${venue.reason||"capacity and schedule suitable"}`);
    const inventory=result.resource_requirement_forecast?.recommendations||[],estimated=inventory.filter(resource=>Number(resource.estimated_required_quantity)>0).map(resource=>`${resource.resource_name}: ${Number(resource.estimated_required_quantity)} required`);
    const inventorySnapshot=inventory.slice(0,4).map(resource=>`${resource.resource_name} ${Number(resource.availableQuantity)||0}/${Number(resource.total_quantity)||0} available`);
    const equipmentText=estimated.length?`Equipment estimates: ${estimated.join(", ")}`:inventorySnapshot.length?`Insufficient data for forecasting; slot inventory: ${inventorySnapshot.join(", ")}`:"No resource inventory is registered";
    const text=[venues.length?`Venue options: ${venues.join("; ")}`:venueRows.length?`No suitable venue: ${venueRows.slice(0,2).map(venue=>venue.reason||venue.venue_name).join("; ")}`:"No venue records available",equipmentText].join(" · ");
    return `<tr><td>${escapeHtml(item.event.event_name)}</td><td>${escapeHtml(formatDate(item.event.event_date))}</td><td>${escapeHtml(text)}</td><td>${escapeHtml(estimated.length?"Quantity estimated from completed same-category assignment history":"Inventory availability is shown for review; no event requirement is inferred without sufficient history")}</td></tr>`;
  }).join(""):'<tr><td colspan="4" class="dashboard-empty">No upcoming resource-demand forecasts are available.</td></tr>';

  const rows=document.getElementById("forecastEventRows");
  rows.innerHTML=data.upcoming.length?data.upcoming.map(event=>{
    const item=forecasts.find(candidate=>String(candidate.event.id)===String(event.id)), result=item?.result, count=result?.attendance_forecast?.estimated_attendees;
    const suitable=(result?.venue_capacity_requirement?.venue_recommendations||[]).filter(venue=>venue.recommended).length;
    const budget=item?.budgetEstimate;
    const method=result?.attendance_forecast?.source||result?.attendance_forecast?.method||"Insufficient data for forecasting";
    return `<tr><td>${escapeHtml(event.event_name)}</td><td>${escapeHtml(event.event_type)}</td><td>${escapeHtml(formatDate(event.event_date))}</td><td>${Number(event.expected_attendees||0).toLocaleString("en-IN")}</td><td>${count===null||count===undefined?"Insufficient data for forecasting":Number(count).toLocaleString("en-IN")}</td><td>${result?suitable.toLocaleString("en-IN"):"Unavailable"}</td><td>${budget?.amount===null||!budget?"Insufficient data":escapeHtml(forecastMoney(budget.amount,budget.currency))}</td><td>${escapeHtml(method)}</td></tr>`;
  }).join(""):'<tr><td colspan="8" class="dashboard-empty">No upcoming events are available.</td></tr>';

  const checks=[{label:"Event Management",ok:data.sources.events},{label:"Attendee Registration",ok:data.sources.registration},{label:"Budget Management",ok:data.sources.budget},{label:"Analytics",ok:data.sources.analytics},{label:"Venue Availability",ok:data.sources.venues},{label:"Resource Inventory",ok:data.sources.resources},{label:"Forecasting and Optimization",ok:available.length>0}];
  document.getElementById("forecastIntegrationStatus").innerHTML=checks.map(check=>`<div class="forecast-integration-row"><span class="forecast-health-dot ${check.ok?"":"is-down"}"></span><strong>${escapeHtml(check.label)}</strong><span>${check.ok?"Connected":"Unavailable"}</span></div>`).join("");
}
async function loadOperationalForecastDashboard() {
  const requestId=++operationalForecastRequestId; operationalForecastLoading=true; renderOperationalForecastDashboard(null); let partialError="";
  const endpoints=["/events","/attendees?limit=1","/budgets","/analytics/dashboard","/venues/utilization","/resources/utilization"];
  const settled=await Promise.allSettled(endpoints.map(endpoint=>financeApiRequest(endpoint)));
  if(requestId!==operationalForecastRequestId)return;
  const sourceResults=Object.fromEntries(["events","registration","budget","analytics","venues","resources"].map((key,index)=>[key,settled[index].status==="fulfilled"]));
  const get=(index)=>settled[index].status==="fulfilled"?settled[index].value:null;
  const eventResponse=get(0), budgetResponse=get(2), analyticsResponse=get(3);
  const events=eventResponse?.data||[], budgets=budgetResponse?.data||[], analytics=analyticsResponse?.data||{};
  if(!sourceResults.events||!sourceResults.analytics)partialError="Event or Analytics API is unavailable; forecast results may be incomplete.";
  const today=forecastToday(), upcoming=events.filter(event=>event.event_date>=today&&!['Cancelled','Completed'].includes(event.status)).sort((a,b)=>a.event_date.localeCompare(b.event_date));
  const forecasts=[];
  for(let index=0;index<upcoming.length;index+=4){
    const chunk=upcoming.slice(index,index+4);
    const results=await Promise.all(chunk.map(async event=>{
      try{
        const response=await financeApiRequest("/optimization/forecast",{method:"POST",body:JSON.stringify({event_id:Number(event.id)})});
        const estimate=response.data.attendance_forecast?.estimated_attendees;
        return {event,result:response.data,budgetEstimate:Number.isSafeInteger(estimate)?estimateOperationalBudget(event,estimate,events,budgets):{amount:null,currency:null,limitation:"Insufficient data for forecasting"}};
      }catch(error){return {event,result:null,error:error.message,budgetEstimate:{amount:null,currency:null,limitation:"Insufficient data for forecasting"}};}
    })); forecasts.push(...results);
  }
  if(upcoming.length&&!forecasts.some(item=>item.result))partialError=partialError||"Forecasting API could not produce forecasts for the upcoming events.";
  const data={events,upcoming,budgets,analytics,sources:sourceResults,forecasts};
  operationalForecastLoading=false; renderOperationalForecastDashboard(data,partialError);
}

function renderEventPerformanceReport() {
  const rowsElement = document.getElementById("performanceReportRows");
  const summaryElement = document.getElementById("performanceReportSummary");
  const messageElement = document.getElementById("performanceReportMessage");
  const refreshButton = document.getElementById("refreshPerformanceReport");
  const eventFilter = document.getElementById("performanceEventFilter");
  const events = eventPerformanceReportData?.events || [];

  if (eventPerformanceReportLoading) {
    messageElement.textContent = "Loading event performance from the backend…";
    rowsElement.innerHTML = '<tr><td colspan="9" class="dashboard-empty">Loading event performance…</td></tr>';
    summaryElement.textContent = "Loading report…";
    refreshButton.disabled = true;
    return;
  }
  refreshButton.disabled = false;
  if (eventPerformanceReportError || !eventPerformanceReportData) {
    const error = eventPerformanceReportError || "Event performance data is unavailable.";
    messageElement.textContent = error;
    messageElement.classList.add("is-error");
    rowsElement.innerHTML = `<tr><td colspan="9" class="dashboard-empty dashboard-error-cell">${escapeHtml(error)}</td></tr>`;
    summaryElement.textContent = "Report unavailable";
    return;
  }
  messageElement.classList.remove("is-error");
  messageElement.textContent = "Showing live data from the EventSphere database.";

  const selectedId = eventFilter.value || "all";
  const from = document.getElementById("performanceDateFrom").value;
  const to = document.getElementById("performanceDateTo").value;
  if (from && to && from > to) {
    messageElement.textContent = "The start date must be on or before the end date.";
    messageElement.classList.add("is-error");
    rowsElement.innerHTML = '<tr><td colspan="9" class="dashboard-empty">Adjust the date range to view event performance.</td></tr>';
    summaryElement.textContent = "0 events";
    return;
  }

  const attendeesByEvent = new Map();
  eventPerformanceReportData.attendees.forEach((attendee) => {
    const key = String(attendee.event_id);
    attendeesByEvent.set(key, (attendeesByEvent.get(key) || 0) + 1);
  });
  const summariesByEvent = new Map(eventPerformanceReportData.budgetSummaries.map((summary) => [String(summary.event_id), summary]));
  const filtered = events.filter((event) => {
    const date = String(event.event_date || "");
    return (selectedId === "all" || String(event.id) === selectedId)
      && (!from || date >= from)
      && (!to || date <= to);
  });

  if (!events.length) {
    rowsElement.innerHTML = '<tr><td colspan="9" class="dashboard-empty">No event report data is available yet. Create an event to begin tracking performance.</td></tr>';
  } else if (!filtered.length) {
    rowsElement.innerHTML = '<tr><td colspan="9" class="dashboard-empty">No events match the selected event and date filters.</td></tr>';
  } else {
    rowsElement.innerHTML = filtered.map((event) => {
      const budget = summariesByEvent.get(String(event.id));
      const hasBudget = budget && budget.total_budget !== null;
      const currency = budget?.currency || "INR";
      const expenses = Number(budget?.total_expenses || 0);
      const remaining = hasBudget ? Number(budget.remaining_budget) : null;
      const utilization = hasBudget ? Number(budget.budget_utilization_percentage) : null;
      const utilizationMarkup = utilization === null
        ? '<span class="dashboard-no-budget">No budget</span>'
        : `<div class="dashboard-utilization"><div class="dashboard-utilization-track"><span class="${utilization > 100 ? "is-over" : ""}" style="width:${Math.max(0, Math.min(100, utilization))}%"></span></div><strong class="${utilization > 100 ? "dashboard-over-budget-text" : ""}">${utilization.toLocaleString("en-IN", { maximumFractionDigits: 1 })}%</strong></div>`;
      return `<tr><td><strong>${escapeHtml(event.event_name || `Event ${event.id}`)}</strong></td><td>${escapeHtml(formatDate(event.event_date))}</td><td>${escapeHtml(event.event_type || "—")}</td><td>${Number(attendeesByEvent.get(String(event.id)) || 0).toLocaleString("en-IN")}</td><td>${Number(event.expected_attendees || 0).toLocaleString("en-IN")}</td><td>${hasBudget ? escapeHtml(financeCurrency(budget.total_budget, currency)) : '<span class="dashboard-no-budget">No budget</span>'}</td><td>${escapeHtml(financeCurrency(expenses, currency))}</td><td>${remaining === null ? '<span class="dashboard-no-budget">No budget</span>' : `<span class="${remaining < 0 ? "dashboard-over-budget-text" : ""}">${escapeHtml(financeCurrency(remaining, currency))}</span>`}</td><td>${utilizationMarkup}</td></tr>`;
    }).join("");
  }
  summaryElement.textContent = `${filtered.length.toLocaleString("en-IN")} of ${events.length.toLocaleString("en-IN")} event${events.length === 1 ? "" : "s"}`;
}

async function loadEventPerformanceReport() {
  const requestId = ++eventPerformanceReportRequestId;
  eventPerformanceReportLoading = true;
  eventPerformanceReportError = "";
  renderEventPerformanceReport();
  try {
    const [eventResponse, attendeeResponse, expenseResponse] = await Promise.all([
      financeApiRequest("/events"),
      financeApiRequest("/attendees"),
      financeApiRequest("/expenses"),
    ]);
    if (!Array.isArray(eventResponse.data) || !Array.isArray(attendeeResponse.data)
      || !Array.isArray(expenseResponse.budget_summaries)) {
      throw new Error("The backend returned incomplete event performance data.");
    }
    if (requestId !== eventPerformanceReportRequestId) return;
    eventPerformanceReportData = {
      events: eventResponse.data,
      attendees: attendeeResponse.data,
      budgetSummaries: expenseResponse.budget_summaries,
    };
    const select = document.getElementById("performanceEventFilter");
    const selected = select.value || "all";
    select.replaceChildren(new Option("All events", "all"));
    eventResponse.data.forEach((event) => select.add(new Option(event.event_name || `Event ${event.id}`, String(event.id))));
    select.value = eventResponse.data.some((event) => String(event.id) === selected) ? selected : "all";
  } catch (error) {
    if (requestId !== eventPerformanceReportRequestId) return;
    eventPerformanceReportData = null;
    eventPerformanceReportError = error.message || "Event performance could not be loaded from the backend.";
  } finally {
    if (requestId === eventPerformanceReportRequestId) {
      eventPerformanceReportLoading = false;
      renderEventPerformanceReport();
    }
  }
}

function renderAttendeeRegistrationReport() {
  const rowsElement = document.getElementById("attendeeReportRows");
  const messageElement = document.getElementById("attendeeReportMessage");
  const countElement = document.getElementById("attendeeReportResultCount");
  const refreshButton = document.getElementById("refreshAttendeeReport");
  const eventFilter = document.getElementById("attendeeReportEventFilter");
  const setCounts = (total, active, cancelled) => {
    document.getElementById("attendeeReportTotal").textContent = total.toLocaleString("en-IN");
    document.getElementById("attendeeReportActive").textContent = active.toLocaleString("en-IN");
    document.getElementById("attendeeReportCancelled").textContent = cancelled.toLocaleString("en-IN");
  };

  if (attendeeRegistrationReportLoading) {
    messageElement.textContent = "Loading registrations from the backend…";
    messageElement.classList.remove("is-error");
    rowsElement.innerHTML = '<tr><td colspan="8" class="dashboard-empty">Loading attendee registrations…</td></tr>';
    countElement.textContent = "Loading registrations…";
    setCounts(0, 0, 0);
    refreshButton.disabled = true;
    return;
  }
  refreshButton.disabled = false;
  if (attendeeRegistrationReportError || !attendeeRegistrationReportData) {
    const error = attendeeRegistrationReportError || "Attendee registration data is unavailable.";
    messageElement.textContent = error;
    messageElement.classList.add("is-error");
    rowsElement.innerHTML = `<tr><td colspan="8" class="dashboard-empty dashboard-error-cell">${escapeHtml(error)}</td></tr>`;
    countElement.textContent = "Report unavailable";
    setCounts(0, 0, 0);
    return;
  }
  messageElement.classList.remove("is-error");
  messageElement.textContent = "Showing live registration records from the EventSphere database.";

  const selectedEvent = eventFilter.value || "all";
  const from = document.getElementById("attendeeReportDateFrom").value;
  const to = document.getElementById("attendeeReportDateTo").value;
  const selectedStatus = document.getElementById("attendeeReportStatusFilter").value || "all";
  if (from && to && from > to) {
    messageElement.textContent = "The start date must be on or before the end date.";
    messageElement.classList.add("is-error");
    rowsElement.innerHTML = '<tr><td colspan="8" class="dashboard-empty">Adjust the registration date range to view records.</td></tr>';
    countElement.textContent = "0 registrations";
    setCounts(0, 0, 0);
    return;
  }

  const registrations = attendeeRegistrationReportData.attendees.filter((attendee) => {
    const date = String(attendee.registration_date || "");
    return (selectedEvent === "all" || String(attendee.event_id) === selectedEvent)
      && (!from || date >= from)
      && (!to || date <= to)
      && (selectedStatus === "all" || attendee.status === selectedStatus);
  }).sort((a, b) => String(b.registration_date).localeCompare(String(a.registration_date))
    || String(a.registration_id).localeCompare(String(b.registration_id)));

  const activeCount = registrations.filter((attendee) => attendee.status === "Active").length;
  const cancelledCount = registrations.filter((attendee) => attendee.status === "Cancelled").length;
  setCounts(registrations.length, activeCount, cancelledCount);
  if (!registrations.length) {
    const noRecords = attendeeRegistrationReportData.attendees.length
      ? "No registrations match the selected filters."
      : "No attendee registrations are recorded yet.";
    messageElement.textContent = noRecords;
    rowsElement.innerHTML = `<tr><td colspan="8" class="dashboard-empty">${escapeHtml(noRecords)}</td></tr>`;
  } else {
    rowsElement.innerHTML = registrations.map((attendee) => {
      const status = attendee.status === "Cancelled" ? "Cancelled" : "Active";
      const statusClassName = status === "Cancelled" ? "status-cancelled" : "status-active";
      return `<tr><td><strong>${escapeHtml(attendee.registration_id)}</strong></td><td>${escapeHtml(attendee.full_name)}</td><td>${escapeHtml(attendee.email)}</td><td>${escapeHtml(attendee.phone)}</td><td>${escapeHtml(attendee.event_name || `Event ${attendee.event_id}`)}</td><td>${escapeHtml(attendee.category)}</td><td>${escapeHtml(formatDate(attendee.registration_date))}</td><td><span class="status ${statusClassName}">${status}</span></td></tr>`;
    }).join("");
  }
  countElement.textContent = `${registrations.length.toLocaleString("en-IN")} registration${registrations.length === 1 ? "" : "s"} shown`;
}

async function loadAttendeeRegistrationReport() {
  const requestId = ++attendeeRegistrationReportRequestId;
  attendeeRegistrationReportLoading = true;
  attendeeRegistrationReportError = "";
  renderAttendeeRegistrationReport();
  try {
    const [eventResponse, attendeeResponse] = await Promise.all([
      financeApiRequest("/events"),
      financeApiRequest("/attendees"),
    ]);
    if (!Array.isArray(eventResponse.data) || !Array.isArray(attendeeResponse.data)) {
      throw new Error("The backend returned incomplete attendee registration data.");
    }
    if (requestId !== attendeeRegistrationReportRequestId) return;
    attendeeRegistrationReportData = { events: eventResponse.data, attendees: attendeeResponse.data };
    const select = document.getElementById("attendeeReportEventFilter");
    const selected = select.value || "all";
    select.replaceChildren(new Option("All events", "all"));
    eventResponse.data.forEach((event) => select.add(new Option(event.event_name || `Event ${event.id}`, String(event.id))));
    select.value = eventResponse.data.some((event) => String(event.id) === selected) ? selected : "all";
  } catch (error) {
    if (requestId !== attendeeRegistrationReportRequestId) return;
    attendeeRegistrationReportData = null;
    attendeeRegistrationReportError = error.message || "Attendee registrations could not be loaded from the backend.";
  } finally {
    if (requestId === attendeeRegistrationReportRequestId) {
      attendeeRegistrationReportLoading = false;
      renderAttendeeRegistrationReport();
    }
  }
}

function renderEventBudgetReport() {
  const rowsElement = document.getElementById("budgetReportRows");
  const messageElement = document.getElementById("budgetReportMessage");
  const summaryElement = document.getElementById("budgetReportSummary");
  const refreshButton = document.getElementById("refreshBudgetReport");
  if (eventBudgetReportLoading) {
    messageElement.textContent = "Loading event budgets from the backend…";
    messageElement.classList.remove("is-error", "is-info");
    rowsElement.innerHTML = '<tr><td colspan="7" class="dashboard-empty">Loading budget report…</td></tr>';
    summaryElement.textContent = "Loading report…";
    refreshButton.disabled = true;
    return;
  }
  refreshButton.disabled = false;
  if (eventBudgetReportError || !eventBudgetReportData) {
    const error = eventBudgetReportError || "Event budget data is unavailable.";
    messageElement.textContent = error;
    messageElement.classList.remove("is-info");
    messageElement.classList.add("is-error");
    rowsElement.innerHTML = `<tr><td colspan="7" class="dashboard-empty dashboard-error-cell">${escapeHtml(error)}</td></tr>`;
    summaryElement.textContent = "Report unavailable";
    return;
  }
  const { events, budgets, budgetSummaries } = eventBudgetReportData;
  const selectedEvent = document.getElementById("budgetReportEventFilter").value || "all";
  const from = document.getElementById("budgetReportDateFrom").value;
  const to = document.getElementById("budgetReportDateTo").value;
  if (from && to && from > to) {
    messageElement.textContent = "The start date must be on or before the end date.";
    messageElement.classList.remove("is-info");
    messageElement.classList.add("is-error");
    rowsElement.innerHTML = '<tr><td colspan="7" class="dashboard-empty">Adjust the event date range to view budget data.</td></tr>';
    summaryElement.textContent = "0 events";
    return;
  }

  const budgetByEvent = new Map(budgets.map((budget) => [String(budget.event_id), budget]));
  const summaryByEvent = new Map(budgetSummaries.map((summary) => [String(summary.event_id), summary]));
  const filtered = events.filter((event) => {
    const date = String(event.event_date || "");
    return (selectedEvent === "all" || String(event.id) === selectedEvent)
      && (!from || date >= from)
      && (!to || date <= to);
  });
  const assignedCount = filtered.filter((event) => budgetByEvent.has(String(event.id))).length;
  const overBudgetCount = filtered.filter((event) => {
    const budget = budgetByEvent.get(String(event.id));
    const summary = summaryByEvent.get(String(event.id));
    return budget && Number(summary?.total_expenses || 0) > Number(budget.total_budget);
  }).length;

  if (!events.length) {
    messageElement.textContent = "No budget records are available because no events have been created yet.";
    messageElement.classList.remove("is-error");
    messageElement.classList.add("is-info");
    rowsElement.innerHTML = '<tr><td colspan="7" class="dashboard-empty">No event budget data is available yet.</td></tr>';
  } else if (!filtered.length) {
    messageElement.textContent = "No events match the selected event and date filters.";
    messageElement.classList.remove("is-error", "is-info");
    rowsElement.innerHTML = '<tr><td colspan="7" class="dashboard-empty">Adjust the filters to view event budget data.</td></tr>';
  } else {
    const noBudgetRecords = budgets.length === 0;
    messageElement.textContent = noBudgetRecords
      ? "No budget records are assigned yet. Events are listed with any recorded expenses."
      : `${budgets.length.toLocaleString("en-IN")} assigned budget${budgets.length === 1 ? "" : "s"} loaded from the backend.`;
    messageElement.classList.remove("is-error");
    messageElement.classList.toggle("is-info", noBudgetRecords);
    rowsElement.innerHTML = filtered.map((event) => {
      const budget = budgetByEvent.get(String(event.id));
      const expenseSummary = summaryByEvent.get(String(event.id));
      const actual = Number(expenseSummary?.total_expenses || 0);
      const totalBudget = budget ? Number(budget.total_budget) : null;
      const hasBudget = totalBudget !== null && totalBudget > 0;
      const currency = budget?.currency || "INR";
      const remaining = hasBudget ? Math.round((totalBudget - actual + Number.EPSILON) * 100) / 100 : null;
      const utilization = hasBudget ? Math.round((actual / totalBudget * 100 + Number.EPSILON) * 100) / 100 : null;
      const overBudget = hasBudget && actual > totalBudget;
      const status = !hasBudget
        ? '<span class="budget-report-status budget-report-no-budget">No budget assigned</span>'
        : overBudget
          ? '<span class="budget-report-status budget-report-over-status">Over budget</span>'
          : '<span class="budget-report-status budget-report-within">Within budget</span>';
      return `<tr class="${overBudget ? "budget-report-over" : ""}"><td><strong>${escapeHtml(event.event_name || `Event ${event.id}`)}</strong></td><td>${escapeHtml(formatDate(event.event_date))}</td><td>${hasBudget ? escapeHtml(financeCurrency(totalBudget, currency)) : '<span class="dashboard-no-budget">No budget</span>'}</td><td>${escapeHtml(financeCurrency(actual, currency))}</td><td>${remaining === null ? '<span class="dashboard-no-budget">No budget</span>' : `<span class="${overBudget ? "dashboard-over-budget-text" : ""}">${escapeHtml(financeCurrency(remaining, currency))}</span>`}</td><td>${utilization === null ? '<span class="dashboard-no-budget">No budget</span>' : `<strong class="${overBudget ? "dashboard-over-budget-text" : ""}">${utilization.toLocaleString("en-IN", { maximumFractionDigits: 2 })}%</strong>`}</td><td>${status}</td></tr>`;
    }).join("");
  }
  summaryElement.textContent = `${filtered.length.toLocaleString("en-IN")} event${filtered.length === 1 ? "" : "s"} · ${assignedCount.toLocaleString("en-IN")} with budgets · ${overBudgetCount.toLocaleString("en-IN")} over budget`;
}

async function loadEventBudgetReport() {
  const requestId = ++eventBudgetReportRequestId;
  eventBudgetReportLoading = true;
  eventBudgetReportError = "";
  renderEventBudgetReport();
  try {
    const [eventResponse, budgetResponse, expenseResponse] = await Promise.all([
      financeApiRequest("/events"),
      financeApiRequest("/budgets"),
      financeApiRequest("/expenses"),
    ]);
    if (!Array.isArray(eventResponse.data) || !Array.isArray(budgetResponse.data)
      || !Array.isArray(expenseResponse.budget_summaries)) {
      throw new Error("The backend returned incomplete event budget data.");
    }
    if (requestId !== eventBudgetReportRequestId) return;
    eventBudgetReportData = {
      events: eventResponse.data,
      budgets: budgetResponse.data,
      budgetSummaries: expenseResponse.budget_summaries,
    };
    const select = document.getElementById("budgetReportEventFilter");
    const selected = select.value || "all";
    select.replaceChildren(new Option("All events", "all"));
    eventResponse.data.forEach((event) => select.add(new Option(event.event_name || `Event ${event.id}`, String(event.id))));
    select.value = eventResponse.data.some((event) => String(event.id) === selected) ? selected : "all";
  } catch (error) {
    if (requestId !== eventBudgetReportRequestId) return;
    eventBudgetReportData = null;
    eventBudgetReportError = error.message || "Event budgets could not be loaded from the backend.";
  } finally {
    if (requestId === eventBudgetReportRequestId) {
      eventBudgetReportLoading = false;
      renderEventBudgetReport();
    }
  }
}

function renderVendorPerformanceReport() {
  const rowsElement = document.getElementById("vendorPerformanceRows");
  const messageElement = document.getElementById("vendorPerformanceMessage");
  const resultCount = document.getElementById("vendorPerformanceResultCount");
  const assignmentByVendor = new Map();
  vendorAssignments.forEach((assignment) => {
    const key = String(assignment.vendorId);
    const current = assignmentByVendor.get(key) || [];
    current.push(assignment);
    assignmentByVendor.set(key, current);
  });

  document.getElementById("vendorPerformanceTotal").textContent = vendors.length.toLocaleString("en-IN");
  document.getElementById("vendorPerformanceActive").textContent = vendors.filter(vendor => vendor.contractStatus === "Active").length.toLocaleString("en-IN");
  document.getElementById("vendorPerformancePending").textContent = vendors.filter(vendor => vendor.contractStatus === "Pending").length.toLocaleString("en-IN");
  document.getElementById("vendorPerformanceAssignments").textContent = vendorAssignments.length.toLocaleString("en-IN");

  const categoryFilter = document.getElementById("vendorPerformanceCategoryFilter");
  const eventFilter = document.getElementById("vendorPerformanceEventFilter");
  const statusFilter = document.getElementById("vendorPerformanceStatusFilter");
  const refreshOptions = (select, firstLabel, values) => {
    const selected = select.value || "all";
    select.replaceChildren(new Option(firstLabel, "all"));
    [...new Set(values.filter(Boolean).map(String))].sort((a, b) => a.localeCompare(b)).forEach(value => select.add(new Option(value, value)));
    select.value = [...select.options].some(option => option.value === selected) ? selected : "all";
  };
  refreshOptions(categoryFilter, "All categories", vendors.map(vendor => vendor.serviceCategory));
  const selectedEventOption = eventFilter.value || "all";
  eventFilter.replaceChildren(new Option("All events", "all"));
  [...events].sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""))).forEach(event => eventFilter.add(new Option(event.name || `Event ${event.id}`, String(event.id))));
  eventFilter.value = events.some(event => String(event.id) === selectedEventOption) ? selectedEventOption : "all";
  refreshOptions(statusFilter, "All statuses", vendors.map(vendor => vendor.contractStatus));

  if (vendorPerformanceError) {
    messageElement.textContent = vendorPerformanceError;
    messageElement.classList.add("is-error");
    rowsElement.innerHTML = `<tr><td colspan="8" class="dashboard-empty dashboard-error-cell">${escapeHtml(vendorPerformanceError)}</td></tr>`;
    resultCount.textContent = "Vendor report unavailable";
    return;
  }
  messageElement.classList.remove("is-error");
  if (!vendors.length) {
    messageElement.textContent = "No vendor records are available in this browser. Register vendors in Vendor Management to populate this report.";
    rowsElement.innerHTML = '<tr><td colspan="8" class="dashboard-empty">No vendor performance data is available.</td></tr>';
    resultCount.textContent = "0 vendors";
    return;
  }

  const nameQuery = document.getElementById("vendorPerformanceNameFilter").value.trim().toLocaleLowerCase();
  const category = categoryFilter.value;
  const selectedEvent = eventFilter.value;
  const status = statusFilter.value;
  const eventNameById = new Map(events.map(event => [String(event.id), event.name]));
  const filtered = vendors.filter((vendor) => {
    const linked = assignmentByVendor.get(String(vendor.id)) || [];
    const matchesName = !nameQuery || String(vendor.companyName || "").toLocaleLowerCase().includes(nameQuery);
    const matchesCategory = category === "all" || vendor.serviceCategory === category;
    const matchesStatus = status === "all" || vendor.contractStatus === status;
    const matchesEvent = selectedEvent === "all" || linked.some(assignment => String(assignment.eventId) === selectedEvent);
    return matchesName && matchesCategory && matchesStatus && matchesEvent;
  }).sort((a, b) => String(a.companyName || "").localeCompare(String(b.companyName || "")));

  if (!vendorAssignments.length) {
    messageElement.textContent = "Vendor records are available, but no event assignments have been recorded.";
  } else {
    messageElement.textContent = "Showing vendor and assignment data from the existing Vendor Management records. Approval decisions are not tracked.";
  }
  if (!filtered.length) {
    rowsElement.innerHTML = '<tr><td colspan="8" class="dashboard-empty">No vendors match the selected filters.</td></tr>';
  } else {
    rowsElement.innerHTML = filtered.map((vendor) => {
      const linked = assignmentByVendor.get(String(vendor.id)) || [];
      const assignedNames = [...new Set(linked.map(assignment => eventNameById.get(String(assignment.eventId)) || "Event no longer available"))].sort((a, b) => a.localeCompare(b));
      const contractStatus = String(vendor.contractStatus || "Not provided");
      const statusClass = { Pending: "status-planned", Active: "status-active", Completed: "status-completed" }[contractStatus] || "status-completed";
      return `<tr><td><strong>${escapeHtml(vendor.companyName || "Unnamed vendor")}</strong></td><td>${escapeHtml(vendor.serviceCategory || "Not provided")}</td><td>${escapeHtml(vendor.contactPerson || "Not provided")}</td><td>${escapeHtml(vendor.email || "Not provided")}</td><td>${escapeHtml(vendor.phone || "Not provided")}</td><td>${assignedNames.length ? assignedNames.map(name => `<span class="vendor-performance-event">${escapeHtml(name)}</span>`).join("") : '<span class="dashboard-no-budget">No assignments</span>'}</td><td><strong>${linked.length.toLocaleString("en-IN")}</strong></td><td><span class="status ${statusClass}">Contract: ${escapeHtml(contractStatus)}</span><small class="vendor-approval-unavailable">Approval: not tracked</small></td></tr>`;
    }).join("");
  }
  resultCount.textContent = `${filtered.length.toLocaleString("en-IN")} of ${vendors.length.toLocaleString("en-IN")} vendor${vendors.length === 1 ? "" : "s"}`;
}

function loadVendorPerformanceReport() {
  vendorPerformanceError = "";
  try {
    const vendorStorage = localStorage.getItem(VENDOR_STORAGE_KEY);
    const assignmentStorage = localStorage.getItem(VENDOR_ASSIGNMENT_STORAGE_KEY);
    if (!hasValidVendorStore(vendorStorage) || !hasValidVendorAssignmentStore(assignmentStorage)) {
      throw new Error("Saved vendor or assignment data is invalid and could not be loaded.");
    }
    vendors = parseVendors(vendorStorage);
    vendorAssignments = parseVendorAssignments(assignmentStorage);
  } catch (error) {
    vendorPerformanceError = error.message || "Vendor records could not be read from browser storage.";
  }
  renderVendorPerformanceReport();
}

function populateFinanceEventSelectors() {
  const selectors = [
    { id: "budgetEventSelect", placeholder: financeEventsLoading ? "Loading backend events…" : financeEventsError ? "Backend events unavailable" : financeEvents.length ? "Select an event" : "No backend events available" },
    { id: "expenseFormEvent", placeholder: financeEventsLoading ? "Loading backend events…" : financeEventsError ? "Backend events unavailable" : financeEvents.length ? "Select an event" : "No backend events available" },
    { id: "expenseSummaryEvent", placeholder: financeEventsLoading ? "Loading backend events…" : financeEventsError ? "Backend events unavailable" : financeEvents.length ? "Select an event" : "No backend events available" },
  ];
  selectors.forEach(({ id, placeholder }) => {
    const select = document.getElementById(id);
    if (!select) return;
    const selected = select.value;
    select.replaceChildren(new Option(placeholder, ""));
    financeEvents.forEach(event => select.add(new Option(`${event.event_name} (${event.id})`, String(event.id))));
    if (financeEvents.some(event => String(event.id) === selected)) select.value = selected;
    select.disabled = financeEventsLoading || Boolean(financeEventsError) || financeEvents.length === 0
      || (id === "budgetEventSelect" && (budgetRecordsLoading || Boolean(budgetRecordsError)));
  });

  ["budgetEventFilter", "expenseEventFilter"].forEach(id => {
    const select = document.getElementById(id);
    if (!select) return;
    const selected = select.value || "all";
    select.replaceChildren(new Option("All events", "all"));
    financeEvents.forEach(event => select.add(new Option(`${event.event_name} (${event.id})`, String(event.id))));
    if (selected === "all" || financeEvents.some(event => String(event.id) === selected)) select.value = selected;
    select.disabled = financeEventsLoading || Boolean(financeEventsError);
  });

  refreshBudgetSubmitState();
  refreshExpenseSubmitState();
}

function refreshBudgetSubmitState() {
  const button = document.getElementById("budgetSubmitButton");
  const form = document.getElementById("budgetForm");
  if (!button || !form) return;
  button.disabled = budgetSubmissionInProgress || financeEventsLoading || budgetRecordsLoading || Boolean(budgetRecordsError) || Boolean(financeEventsError)
    || financeEvents.length === 0 || !form.elements.event_id.value;
  button.textContent = budgetSubmissionInProgress ? (budgetEditId === null ? "Assigning…" : "Updating…")
    : budgetEditId === null ? "Assign Budget" : "Update Budget";
}

function refreshExpenseSubmitState() {
  const button = document.getElementById("expenseSubmitButton");
  const form = document.getElementById("expenseForm");
  if (!button || !form) return;
  button.disabled = expenseSubmissionInProgress || financeEventsLoading || Boolean(financeEventsError)
    || financeEvents.length === 0 || !form.elements.event_id.value;
  button.textContent = expenseSubmissionInProgress ? (expenseEditId === null ? "Adding…" : "Updating…")
    : expenseEditId === null ? "Add Expense" : "Update Expense";
}

async function loadFinanceEvents() {
  financeEventsLoading = true;
  financeEventsError = "";
  populateFinanceEventSelectors();
  try {
    const response = await financeApiRequest("/events");
    if (!Array.isArray(response.data)) throw new Error("The backend returned an invalid event list.");
    financeEvents = response.data;
  } catch (error) {
    financeEvents = [];
    financeEventsError = error.message || "Backend events could not be loaded.";
    setFinanceMessage("budgetFormMessage", financeEventsError, "error");
    setFinanceMessage("expenseFormMessage", financeEventsError, "error");
  } finally {
    financeEventsLoading = false;
    populateFinanceEventSelectors();
    renderBudgetRecords();
    renderExpenseRecords();
    renderExpenseBudgetSummary();
  }
}

async function loadBudgetRecords() {
  budgetRecordsLoading = true;
  budgetRecordsError = "";
  renderBudgetRecords();
  try {
    const response = await financeApiRequest("/budgets");
    if (!Array.isArray(response.data)) throw new Error("The backend returned an invalid budget list.");
    budgetRecords = response.data;
  } catch (error) {
    budgetRecordsError = error.message || "Budgets could not be loaded from the backend.";
  } finally {
    budgetRecordsLoading = false;
    populateFinanceEventSelectors();
    renderBudgetRecords();
    refreshBudgetSubmitState();
  }
}

async function loadExpenseRecords() {
  expenseRecordsLoading = true;
  expenseRecordsError = "";
  renderExpenseRecords();
  try {
    const response = await financeApiRequest("/expenses");
    if (!Array.isArray(response.data)) throw new Error("The backend returned an invalid expense list.");
    expenseRecords = response.data;
  } catch (error) {
    expenseRecordsError = error.message || "Expenses could not be loaded from the backend.";
  } finally {
    expenseRecordsLoading = false;
    renderExpenseRecords();
  }
}

function formatApprovalAmounts(bucket) {
  const amounts = Object.entries(bucket?.amount_by_currency || {});
  if (!amounts.length) return financeCurrency(0, "INR");
  return amounts.map(([currency, amount]) => financeCurrency(amount, currency)).join(" · ");
}

function renderApprovalSummary() {
  const message = document.getElementById("expenseApprovalListSummary");
  const errorMessage = document.getElementById("expenseApprovalMessage");
  if (!message || !errorMessage) return;
  if (approvalDataLoading) {
    message.textContent = "Loading pending requests…";
    errorMessage.textContent = "";
    errorMessage.classList.remove("error", "success");
    ["Pending", "Approved", "Rejected"].forEach(status => {
      document.getElementById(`approval${status}Count`).textContent = "Loading…";
      document.getElementById(`approval${status}Amount`).textContent = "Loading…";
    });
    return;
  }
  if (approvalDataError) {
    message.textContent = "Approval data unavailable";
    errorMessage.textContent = approvalDataError;
    errorMessage.classList.add("error");
    ["Pending", "Approved", "Rejected"].forEach(status => {
      document.getElementById(`approval${status}Count`).textContent = "—";
      document.getElementById(`approval${status}Amount`).textContent = "—";
    });
    return;
  }
  errorMessage.textContent = "";
  errorMessage.classList.remove("error", "success");
  const pendingCount = approvalSummary?.pending?.count ?? pendingApprovalRecords.length;
  message.textContent = `${pendingCount} expense${pendingCount === 1 ? "" : "s"} awaiting a decision`;
  const buckets = [
    ["Pending", approvalSummary?.pending],
    ["Approved", approvalSummary?.approved],
    ["Rejected", approvalSummary?.rejected],
  ];
  buckets.forEach(([label, values]) => {
    document.getElementById(`approval${label}Count`).textContent = Number(values?.count ?? 0).toLocaleString("en-IN");
    document.getElementById(`approval${label}Amount`).textContent = formatApprovalAmounts(values);
  });
}

function renderPendingApprovalRecords() {
  const table = document.getElementById("pendingExpensesTable");
  if (!table) return;
  table.replaceChildren();
  if (approvalDataLoading) {
    table.innerHTML = '<tr><td colspan="7" class="finance-empty-state">Loading pending expense requests…</td></tr>';
    return;
  }
  if (approvalDataError) {
    table.innerHTML = `<tr><td colspan="7" class="finance-empty-state">${escapeHtml(approvalDataError)}</td></tr>`;
    return;
  }
  if (!pendingApprovalRecords.length) {
    table.innerHTML = '<tr><td colspan="7" class="finance-empty-state">There are no expenses waiting for approval.</td></tr>';
    return;
  }
  pendingApprovalRecords.forEach(expense => {
    const row = document.createElement("tr");
    const currency = expense.budget_currency || "INR";
    row.innerHTML = `<td><strong>${escapeHtml(expense.expense_title)}</strong><small class="finance-count">Request #${escapeHtml(expense.id)}</small></td><td>${escapeHtml(expense.event_name || `Event ${expense.event_id}`)}</td><td>${escapeHtml(expense.category)}</td><td>${escapeHtml(financeCurrency(expense.amount, currency))}</td><td>${escapeHtml(formatDate(expense.expense_date))}</td><td class="finance-description">${escapeHtml(expense.description || "—")}</td><td><div class="approval-actions"><button type="button" class="approval-action approve-action" data-approval-decision="approve" data-id="${escapeHtml(expense.id)}" aria-label="Approve ${escapeHtml(expense.expense_title)}">Approve</button><button type="button" class="approval-action reject-action" data-approval-decision="reject" data-id="${escapeHtml(expense.id)}" aria-label="Reject ${escapeHtml(expense.expense_title)}">Reject</button></div></td>`;
    table.appendChild(row);
  });
}

async function loadExpenseApprovalData() {
  approvalDataLoading = true;
  approvalDataError = "";
  renderApprovalSummary();
  renderPendingApprovalRecords();
  try {
    const [pendingResponse, summaryResponse] = await Promise.all([
      financeApiRequest("/expenses/pending-approval"),
      financeApiRequest("/expenses/approval-summary"),
    ]);
    if (!Array.isArray(pendingResponse.data) || !summaryResponse.data) {
      throw new Error("The backend returned invalid approval data.");
    }
    pendingApprovalRecords = pendingResponse.data;
    approvalSummary = summaryResponse.data;
  } catch (error) {
    pendingApprovalRecords = [];
    approvalSummary = null;
    approvalDataError = error.message || "Expense approval data could not be loaded.";
  } finally {
    approvalDataLoading = false;
    renderApprovalSummary();
    renderPendingApprovalRecords();
  }
}

function renderBudgetRecords() {
  const table = document.getElementById("budgetsTable");
  const filter = document.getElementById("budgetEventFilter");
  if (!table || !filter) return;
  const eventId = filter.value;
  const filtered = budgetRecords.filter(budget => eventId === "all" || String(budget.event_id) === eventId);
  const summary = document.getElementById("budgetListSummary");
  if (summary) summary.textContent = budgetRecordsLoading ? "Loading budgets from backend…" : budgetRecordsError ? "Budgets unavailable" : `${filtered.length} assigned budget${filtered.length === 1 ? "" : "s"}`;
  table.replaceChildren();
  if (budgetRecordsLoading) {
    table.innerHTML = '<tr><td colspan="7" class="finance-empty-state">Loading budgets from the backend…</td></tr>';
    return;
  }
  if (budgetRecordsError) {
    table.innerHTML = `<tr><td colspan="7" class="finance-empty-state">${escapeHtml(budgetRecordsError)}</td></tr>`;
    return;
  }
  if (!filtered.length) {
    const message = budgetRecords.length ? "No budgets match this event filter." : financeEvents.length ? "No budgets are assigned yet. Select an event above to assign one." : "No backend events are available. Create an event through the Event API before assigning a budget.";
    table.innerHTML = `<tr><td colspan="7" class="finance-empty-state">${escapeHtml(message)}</td></tr>`;
    return;
  }
  filtered.forEach(budget => {
    const row = document.createElement("tr");
    row.innerHTML = `<td><strong>${escapeHtml(budget.event_name || `Event ${budget.event_id}`)}</strong><small class="finance-count">ID ${escapeHtml(budget.event_id)}</small></td><td>${escapeHtml(budget.event_date ? formatDate(budget.event_date) : "—")}</td><td>${escapeHtml(budget.venue || "—")}</td><td>${escapeHtml(financeCurrency(budget.total_budget, budget.currency))}</td><td>${escapeHtml(budget.currency || "INR")}</td><td>${escapeHtml(budget.updated_at ? formatDate(String(budget.updated_at).slice(0, 10)) : "—")}</td><td><div class="action-buttons"><button class="action-btn edit-btn" data-budget-action="edit" data-id="${escapeHtml(budget.id)}" title="Edit budget" aria-label="Edit budget for ${escapeHtml(budget.event_name || `event ${budget.event_id}`)}"><i class="fa-solid fa-pen"></i></button></div></td>`;
    table.appendChild(row);
  });
}

function renderExpenseRecords() {
  const table = document.getElementById("expensesTable");
  const eventFilter = document.getElementById("expenseEventFilter");
  const categoryFilter = document.getElementById("expenseCategoryFilter");
  const approvalFilter = document.getElementById("expenseApprovalFilter");
  if (!table || !eventFilter || !categoryFilter || !approvalFilter) return;
  const eventId = eventFilter.value;
  const category = categoryFilter.value;
  const filtered = expenseRecords.filter(expense => (eventId === "all" || String(expense.event_id) === eventId)
    && (category === "all" || expense.category === category)
    && (approvalFilter.value === "all" || expense.approval_status === approvalFilter.value));
  const summary = document.getElementById("expenseListSummary");
  if (summary) summary.textContent = expenseRecordsLoading ? "Loading expenses from backend…" : expenseRecordsError ? "Expenses unavailable" : `Showing ${filtered.length} of ${expenseRecords.length} expense${expenseRecords.length === 1 ? "" : "s"}`;
  table.replaceChildren();
  if (expenseRecordsLoading) {
    table.innerHTML = '<tr><td colspan="8" class="finance-empty-state">Loading expenses from the backend…</td></tr>';
    return;
  }
  if (expenseRecordsError) {
    table.innerHTML = `<tr><td colspan="8" class="finance-empty-state">${escapeHtml(expenseRecordsError)}</td></tr>`;
    return;
  }
  if (!filtered.length) {
    const message = expenseRecords.length ? "No expenses match the selected filters." : financeEvents.length ? "No expenses recorded yet. Add an expense using the form above." : "No backend events are available. Create an event through the Event API before recording expenses.";
    table.innerHTML = `<tr><td colspan="8" class="finance-empty-state">${escapeHtml(message)}</td></tr>`;
    return;
  }
  filtered.forEach(expense => {
    const currency = expense.budget_currency || "INR";
    const row = document.createElement("tr");
    const decisionInfo = expense.approved_by
      ? `<small class="finance-count">${escapeHtml(expense.approval_status)} by ${escapeHtml(expense.approved_by)}${expense.approval_date ? ` · ${escapeHtml(formatDate(String(expense.approval_date).slice(0, 10)))}` : ""}</small>`
      : "";
    const remarks = expense.approval_remarks ? `<small class="finance-count approval-remarks">${escapeHtml(expense.approval_remarks)}</small>` : "";
    row.innerHTML = `<td><strong>${escapeHtml(expense.expense_title)}</strong></td><td>${escapeHtml(expense.event_name || `Event ${expense.event_id}`)}</td><td>${escapeHtml(expense.category)}</td><td>${escapeHtml(financeCurrency(expense.amount, currency))}</td><td>${escapeHtml(formatDate(expense.expense_date))}</td><td><span class="status status-approval status-${escapeHtml(String(expense.approval_status || "Pending").toLowerCase())}">${escapeHtml(expense.approval_status || "Pending")}</span>${decisionInfo}${remarks}</td><td class="finance-description">${escapeHtml(expense.description || "—")}</td><td><div class="action-buttons"><button class="action-btn edit-btn" data-expense-action="edit" data-id="${escapeHtml(expense.id)}" title="Edit expense" aria-label="Edit ${escapeHtml(expense.expense_title)}"><i class="fa-solid fa-pen"></i></button><button class="action-btn delete-btn" data-expense-action="delete" data-id="${escapeHtml(expense.id)}" data-event-id="${escapeHtml(expense.event_id)}" title="Delete expense" aria-label="Delete ${escapeHtml(expense.expense_title)}"><i class="fa-solid fa-trash"></i></button></div></td>`;
    table.appendChild(row);
  });
}

function renderExpenseBudgetSummary() {
  const eventSelect = document.getElementById("expenseSummaryEvent");
  if (!eventSelect) return;
  const selectedId = eventSelect.value;
  const summary = expenseSummary && String(expenseSummary.event_id) === selectedId ? expenseSummary : null;
  const message = document.getElementById("expenseSummaryMessage");
  const overMessage = document.getElementById("expenseOverBudgetMessage");
  const remainingCard = document.getElementById("expenseRemainingCard");
  const bar = document.getElementById("expenseUtilizationBar");
  if (expenseSummaryLoading && selectedId) {
    message.textContent = "Loading the selected event’s budget summary…";
    ["expenseTotalBudget", "expenseTotalSpent", "expenseRemainingBudget", "expenseUtilization"].forEach(id => document.getElementById(id).textContent = "Loading…");
    overMessage.textContent = "";
    bar.style.width = "0%";
    remainingCard.classList.remove("is-over-budget");
    return;
  }
  if (expenseSummaryError && selectedId) {
    message.textContent = expenseSummaryError;
    ["expenseTotalBudget", "expenseTotalSpent", "expenseRemainingBudget", "expenseUtilization"].forEach(id => document.getElementById(id).textContent = "—");
    overMessage.textContent = "";
    bar.style.width = "0%";
    remainingCard.classList.remove("is-over-budget");
    return;
  }
  if (!selectedId || !summary) {
    message.textContent = financeEventsError || (financeEventsLoading ? "Loading backend events…" : financeEvents.length ? "Select an event to view its backend budget summary." : "No backend events are available. Summary values will appear after an event is created through the Event API.");
    ["expenseTotalBudget", "expenseTotalSpent", "expenseRemainingBudget", "expenseUtilization"].forEach(id => document.getElementById(id).textContent = "—");
    overMessage.textContent = "";
    bar.style.width = "0%";
    bar.classList.remove("is-over-budget");
    remainingCard.classList.remove("is-over-budget");
    return;
  }

  const currency = summary.currency || "INR";
  document.getElementById("expenseTotalBudget").textContent = summary.total_budget === null ? "Not assigned" : financeCurrency(summary.total_budget, currency);
  document.getElementById("expenseTotalSpent").textContent = financeCurrency(summary.total_expenses, currency);
  document.getElementById("expenseRemainingBudget").textContent = summary.remaining_budget === null ? "—" : financeCurrency(summary.remaining_budget, currency);
  document.getElementById("expenseUtilization").textContent = summary.budget_utilization_percentage === null ? "—" : `${Number(summary.budget_utilization_percentage).toFixed(2)}%`;
  message.textContent = summary.total_budget === null ? "No budget is assigned to this event. Actual expenses are shown; remaining budget and utilization cannot be calculated." : `${summary.event_name} · Calculated from current backend records.`;
  const utilization = summary.budget_utilization_percentage === null ? 0 : Number(summary.budget_utilization_percentage);
  bar.style.width = `${Math.min(100, Math.max(0, utilization))}%`;
  bar.classList.toggle("is-over-budget", Boolean(summary.over_budget));
  remainingCard.classList.toggle("is-over-budget", Boolean(summary.over_budget));
  overMessage.textContent = summary.over_budget
    ? `Over budget by ${financeCurrency(Math.abs(Number(summary.remaining_budget)), currency)} (${utilization.toFixed(2)}% utilized).`
    : summary.total_budget !== null && utilization >= 90 ? `${utilization.toFixed(2)}% of the event budget is used.` : "";
}

async function loadExpenseBudgetSummary(eventId) {
  if (!eventId) {
    expenseSummary = null;
    expenseSummaryError = "";
    expenseSummaryLoading = false;
    renderExpenseBudgetSummary();
    return;
  }
  expenseSummaryLoading = true;
  expenseSummaryError = "";
  renderExpenseBudgetSummary();
  try {
    const response = await financeApiRequest(`/expenses/event/${encodeURIComponent(eventId)}`);
    expenseSummary = response.budget_summary || null;
    if (!expenseSummary) throw new Error("The backend did not return a budget summary for this event.");
  } catch (error) {
    expenseSummary = null;
    expenseSummaryError = error.message || "The event budget summary could not be loaded.";
  } finally {
    expenseSummaryLoading = false;
    renderExpenseBudgetSummary();
  }
}

function setBudgetFormMode(budget = null, preserveEvent = false) {
  const form = document.getElementById("budgetForm");
  budgetEditId = budget ? Number(budget.id) : null;
  if (budget) {
    form.elements.event_id.value = String(budget.event_id);
    form.elements.total_budget.value = budget.total_budget;
    form.elements.currency.value = budget.currency || "INR";
  } else {
    if (!preserveEvent) form.elements.event_id.value = "";
    form.elements.total_budget.value = "";
    form.elements.currency.value = "INR";
  }
  const title = document.getElementById("budgetPageTitle");
  title.textContent = budgetEditId === null ? "Event Budget Management" : "Update Event Budget";
  refreshBudgetSubmitState();
}

async function loadBudgetForEvent(eventId) {
  const form = document.getElementById("budgetForm");
  if (!eventId) {
    setBudgetFormMode(null);
    setFinanceMessage("budgetFormMessage", "");
    return;
  }
  setBudgetFormMode(null, true);
  const existing = budgetRecords.find(budget => String(budget.event_id) === String(eventId));
  if (!existing) {
    setFinanceMessage("budgetFormMessage", "No budget is assigned to this event yet. Enter an amount to assign one.");
    return;
  }
  try {
    const response = await financeApiRequest(`/budgets/event/${encodeURIComponent(eventId)}`);
    setBudgetFormMode(response.data);
    setFinanceMessage("budgetFormMessage", "This event already has a budget. Update the amount below.");
  } catch (error) {
    if (error.status === 404 && error.code === "BUDGET_NOT_FOUND") {
      setFinanceMessage("budgetFormMessage", "No budget is assigned to this event yet. Enter an amount to assign one.");
      return;
    }
    setFinanceMessage("budgetFormMessage", error.message || "The event budget could not be loaded.", "error");
  }
  refreshBudgetSubmitState();
}

async function editBudget(budgetId) {
  setFinanceMessage("budgetFormMessage", "Loading budget details…");
  try {
    const response = await financeApiRequest(`/budgets/${encodeURIComponent(budgetId)}`);
    setBudgetFormMode(response.data);
    setFinanceMessage("budgetFormMessage", "Budget loaded. Update the amount or currency and save.");
    document.getElementById("budgetForm").scrollIntoView({ behavior: "smooth", block: "center" });
    document.getElementById("budgetForm").elements.total_budget.focus();
  } catch (error) {
    setFinanceMessage("budgetFormMessage", error.message || "The budget could not be loaded.", "error");
  }
}

async function saveBudget(event) {
  event.preventDefault();
  const form = document.getElementById("budgetForm");
  if (!form.reportValidity() || budgetSubmissionInProgress) return;
  if (financeEventsError || financeEventsLoading || !financeEvents.some(item => String(item.id) === form.elements.event_id.value)) {
    setFinanceMessage("budgetFormMessage", financeEventsError || "Select an existing event loaded from the backend.", "error");
    return;
  }
  budgetSubmissionInProgress = true;
  form.setAttribute("aria-busy", "true");
  refreshBudgetSubmitState();
  const editingId = budgetEditId;
  const payload = {
    event_id: Number(form.elements.event_id.value),
    total_budget: Number(form.elements.total_budget.value),
    currency: form.elements.currency.value.trim().toUpperCase(),
  };
  try {
    const response = await financeApiRequest(editingId === null ? "/budgets" : `/budgets/${encodeURIComponent(editingId)}`, {
      method: editingId === null ? "POST" : "PUT",
      body: JSON.stringify(editingId === null ? payload : { total_budget: payload.total_budget, currency: payload.currency }),
    });
    const saved = response.data;
    await loadBudgetRecords();
    setBudgetFormMode(saved);
    setFinanceMessage("budgetFormMessage", editingId === null ? "Budget assigned successfully." : "Budget updated successfully.", "success");
    const summaryEvent = document.getElementById("expenseSummaryEvent");
    summaryEvent.value = String(saved.event_id);
    await loadExpenseBudgetSummary(saved.event_id);
    showToast(editingId === null ? "Event budget assigned." : "Event budget updated.");
  } catch (error) {
    setFinanceMessage("budgetFormMessage", error.message || "The budget could not be saved.", "error");
    if (error.status === 404 || error.status === 409) await loadBudgetRecords();
  } finally {
    budgetSubmissionInProgress = false;
    form.removeAttribute("aria-busy");
    refreshBudgetSubmitState();
  }
}

function setExpenseFormMode(expense = null) {
  const form = document.getElementById("expenseForm");
  expenseEditId = expense ? Number(expense.id) : null;
  document.getElementById("expensePageTitle").textContent = expenseEditId === null ? "Expense Management" : "Update Expense";
  document.getElementById("cancelExpenseEdit").classList.toggle("hidden", expenseEditId === null);
  refreshExpenseSubmitState();
}

function resetExpenseForm() {
  const form = document.getElementById("expenseForm");
  form.reset();
  form.elements.expense_date.value = dateToday();
  setExpenseFormMode(null);
  setFinanceMessage("expenseFormMessage", "");
}

async function editExpense(expenseId) {
  setFinanceMessage("expenseFormMessage", "Loading expense details…");
  try {
    const response = await financeApiRequest(`/expenses/${encodeURIComponent(expenseId)}`);
    const expense = response.data;
    const form = document.getElementById("expenseForm");
    form.elements.expense_title.value = expense.expense_title || "";
    form.elements.description.value = expense.description || "";
    form.elements.event_id.value = String(expense.event_id);
    form.elements.category.value = expense.category;
    form.elements.amount.value = expense.amount;
    form.elements.expense_date.value = expense.expense_date;
    setExpenseFormMode(expense);
    setFinanceMessage("expenseFormMessage", "Expense loaded. Update the details and save.");
    document.getElementById("expenseSummaryEvent").value = String(expense.event_id);
    document.getElementById("expenseEventFilter").value = String(expense.event_id);
    await loadExpenseBudgetSummary(expense.event_id);
    renderExpenseRecords();
    form.scrollIntoView({ behavior: "smooth", block: "center" });
    form.elements.expense_title.focus();
  } catch (error) {
    setFinanceMessage("expenseFormMessage", error.message || "The expense could not be loaded.", "error");
  }
}

async function saveExpense(event) {
  event.preventDefault();
  const form = document.getElementById("expenseForm");
  if (!form.reportValidity() || expenseSubmissionInProgress) return;
  if (financeEventsError || financeEventsLoading || !financeEvents.some(item => String(item.id) === form.elements.event_id.value)) {
    setFinanceMessage("expenseFormMessage", financeEventsError || "Select an existing event loaded from the backend.", "error");
    return;
  }
  expenseSubmissionInProgress = true;
  form.setAttribute("aria-busy", "true");
  refreshExpenseSubmitState();
  const editingId = expenseEditId;
  const payload = {
    event_id: Number(form.elements.event_id.value),
    expense_title: form.elements.expense_title.value.trim(),
    description: form.elements.description.value.trim(),
    category: form.elements.category.value,
    amount: Number(form.elements.amount.value),
    expense_date: form.elements.expense_date.value,
  };
  try {
    const response = await financeApiRequest(editingId === null ? "/expenses" : `/expenses/${encodeURIComponent(editingId)}`, {
      method: editingId === null ? "POST" : "PUT",
      body: JSON.stringify(payload),
    });
    const saved = response.data;
    if (editingId === null) resetExpenseForm();
    else setExpenseFormMode(saved);
    await Promise.all([loadExpenseRecords(), loadExpenseApprovalData()]);
    document.getElementById("expenseSummaryEvent").value = String(saved.event_id);
    await loadExpenseBudgetSummary(saved.event_id);
    setFinanceMessage("expenseFormMessage", editingId === null ? "Expense added successfully." : "Expense updated successfully.", "success");
    showToast(editingId === null ? "Expense added." : "Expense updated.");
  } catch (error) {
    setFinanceMessage("expenseFormMessage", error.message || "The expense could not be saved.", "error");
    if (error.status === 404) {
      await Promise.all([loadFinanceEvents(), loadExpenseRecords(), loadExpenseApprovalData()]);
    }
  } finally {
    expenseSubmissionInProgress = false;
    form.removeAttribute("aria-busy");
    refreshExpenseSubmitState();
  }
}

async function deleteExpense(expenseId, eventId, button) {
  const expense = expenseRecords.find(item => String(item.id) === String(expenseId));
  if (!expense) {
    setFinanceMessage("expenseListMessage", "This expense is no longer in the backend list. Refresh and try again.", "error");
    return;
  }
  if (!confirm(`Delete “${expense.expense_title}”? The expense total and selected event summary will be recalculated.`)) return;
  button.disabled = true;
  setFinanceMessage("expenseListMessage", "Deleting expense and refreshing the budget summary…");
  try {
    await financeApiRequest(`/expenses/${encodeURIComponent(expenseId)}`, { method: "DELETE" });
    await Promise.all([loadExpenseRecords(), loadExpenseApprovalData()]);
    document.getElementById("expenseSummaryEvent").value = String(eventId);
    await loadExpenseBudgetSummary(eventId);
    setFinanceMessage("expenseListMessage", "Expense deleted successfully.", "success");
    showToast("Expense deleted.");
  } catch (error) {
    setFinanceMessage("expenseListMessage", error.message || "The expense could not be deleted.", "error");
    if (error.status === 404) await loadExpenseRecords();
  } finally {
    if (button.isConnected) button.disabled = false;
  }
}

async function decideExpenseApproval(expenseId, decision, button) {
  const expense = pendingApprovalRecords.find(item => String(item.id) === String(expenseId));
  if (!expense) {
    setFinanceMessage("expenseApprovalMessage", "This expense is no longer pending. Refresh the approval list and try again.", "error");
    return;
  }
  if (approvalDecisionInProgress) return;
  const action = decision === "approve" ? "Approve" : "Reject";
  const remarksInput = window.prompt(`${action} “${expense.expense_title}”\n\nOptional approval remarks:`);
  if (remarksInput === null) return;
  if (!window.confirm(`${action} expense “${expense.expense_title}”? This decision can’t be repeated.`)) return;

  approvalDecisionInProgress = true;
  if (button) button.disabled = true;
  setFinanceMessage("expenseApprovalMessage", `${action}ing expense…`);
  try {
    await financeApiRequest(`/expenses/${encodeURIComponent(expenseId)}/${decision}`, {
      method: "PUT",
      body: JSON.stringify({ approved_by: "Organizer", approval_remarks: remarksInput.trim() }),
    });
    await Promise.all([loadExpenseRecords(), loadExpenseApprovalData()]);
    await loadExpenseBudgetSummary(expense.event_id);
    setFinanceMessage("expenseApprovalMessage", `Expense ${decision === "approve" ? "approved" : "rejected"} successfully.`, "success");
    showToast(`Expense ${decision === "approve" ? "approved" : "rejected"}.`);
  } catch (error) {
    setFinanceMessage("expenseApprovalMessage", error.message || `The expense could not be ${decision === "approve" ? "approved" : "rejected"}.`, "error");
    if (error.status === 404 || error.status === 409) await Promise.all([loadExpenseRecords(), loadExpenseApprovalData()]);
  } finally {
    approvalDecisionInProgress = false;
    if (button?.isConnected) button.disabled = false;
  }
}

document.getElementById("budgetForm").addEventListener("submit", saveBudget);
document.getElementById("budgetForm").addEventListener("reset", () => {
  const editing = budgetEditId !== null;
  setTimeout(() => {
    if (editing) setBudgetFormMode(null);
    setFinanceMessage("budgetFormMessage", "");
  }, 0);
});
document.getElementById("budgetEventSelect").addEventListener("change", event => loadBudgetForEvent(event.target.value));
document.getElementById("budgetEventFilter").addEventListener("change", renderBudgetRecords);
document.getElementById("budgetsTable").addEventListener("click", event => {
  const button = event.target.closest("button[data-budget-action='edit']");
  if (button) editBudget(button.dataset.id);
});
document.getElementById("refreshBudgetsButton").addEventListener("click", () => { loadFinanceEvents(); loadBudgetRecords(); });
document.getElementById("expenseForm").addEventListener("submit", saveExpense);
document.getElementById("expenseForm").addEventListener("reset", () => {
  setTimeout(() => {
    setExpenseFormMode(null);
    document.getElementById("expenseForm").elements.expense_date.value = dateToday();
    setFinanceMessage("expenseFormMessage", "");
  }, 0);
});
document.getElementById("cancelExpenseEdit").addEventListener("click", resetExpenseForm);
document.getElementById("expenseSummaryEvent").addEventListener("change", event => loadExpenseBudgetSummary(event.target.value));
document.getElementById("expenseEventFilter").addEventListener("change", renderExpenseRecords);
document.getElementById("expenseCategoryFilter").addEventListener("change", renderExpenseRecords);
document.getElementById("expenseApprovalFilter").addEventListener("change", renderExpenseRecords);
document.getElementById("refreshExpensesButton").addEventListener("click", () => { loadFinanceEvents(); loadExpenseRecords(); loadExpenseApprovalData(); const eventId = document.getElementById("expenseSummaryEvent").value; if (eventId) loadExpenseBudgetSummary(eventId); });
document.getElementById("refreshExpenseApprovalsButton").addEventListener("click", () => { loadExpenseRecords(); loadExpenseApprovalData(); });
document.getElementById("pendingExpensesTable").addEventListener("click", event => {
  const button = event.target.closest("button[data-approval-decision]");
  if (button) decideExpenseApproval(button.dataset.id, button.dataset.approvalDecision, button);
});
document.getElementById("expensesTable").addEventListener("click", event => {
  const button = event.target.closest("button[data-expense-action]");
  if (!button) return;
  if (button.dataset.expenseAction === "edit") editExpense(button.dataset.id);
  else if (button.dataset.expenseAction === "delete") deleteExpense(button.dataset.id, button.dataset.eventId, button);
});

function rebuildAttendeeRegistrations(){
  const apiIds=new Set(apiAttendeeRegistrations.map(registration=>String(registration.id)));
  attendeeRegistrations=[...localAttendeeRegistrations.filter(registration=>!apiIds.has(String(registration.id))),...apiAttendeeRegistrations];
}
function mapApiAttendee(attendee){
  return {
    id:String(attendee.registration_id),
    databaseId:Number(attendee.id),
    fullName:attendee.full_name,
    email:attendee.email,
    phone:attendee.phone,
    notes:attendee.notes||"",
    eventId:attendee.event_id,
    eventName:attendee.event_name,
    eventType:attendee.event_type,
    eventDate:attendee.event_date,
    venue:attendee.venue,
    category:attendee.category,
    registrationDate:attendee.registration_date,
    status:attendee.status
  };
}
function mapApiEvent(event){
  return {id:event.id,name:event.event_name,type:event.event_type,date:event.event_date,startTime:event.start_time,endTime:event.end_time,venue:event.venue,attendees:event.expected_attendees};
}
async function attendeeApiRequest(path,options={}){
  const headers=new Headers(options.headers||{});
  if(options.body!==undefined&&!headers.has("Content-Type"))headers.set("Content-Type","application/json");
  let response;
  try{response=await fetch(`${API_BASE_URL}${path}`,{...options,headers});}
  catch(error){throw new Error(`Could not reach the EventSphere backend at ${API_BASE_URL}. Start the backend and try again.`);}
  let payload;
  try{payload=await response.json();}
  catch(error){throw new Error(`The backend returned an invalid response (${response.status}).`);}
  if(!response.ok){
    const baseMessage=payload?.error?.message||`The backend request failed (${response.status}).`;
    const details=Array.isArray(payload?.error?.details)?payload.error.details.map(detail=>detail.message).filter(Boolean).join(" "):"";
    const apiError=new Error([baseMessage,details].filter(Boolean).join(" "));
    apiError.status=response.status;
    apiError.code=payload?.error?.code;
    apiError.details=payload?.error?.details||[];
    throw apiError;
  }
  return payload;
}
function refreshAttendeeSubmitState(){
  const button=attendeeForm?.querySelector('button[type="submit"]');
  if(!button)return;
  button.disabled=attendeeSubmissionInProgress||attendeeEventsLoading||Boolean(attendeeEventsError)||attendeeApiEvents.length===0;
  button.textContent=attendeeSubmissionInProgress?(attendeeEditDatabaseId===null?"Registering…":"Updating…"):(attendeeEditDatabaseId===null?"Register Attendee":"Update Attendee");
}
function populateAttendeeEventSelectors(){
  const attendeeEventSelect=document.querySelector('#attendeeForm [name="eventId"]');
  const eventFilter=document.getElementById("attendeeEventFilter");
  if(!attendeeEventSelect||!eventFilter)return;
  const selectedEvent=attendeeEventSelect.value,selectedFilter=eventFilter.value;
  attendeeEventSelect.replaceChildren(new Option(
    attendeeEventsLoading?"Loading backend events…":attendeeEventsError?"Backend events unavailable":attendeeApiEvents.length?"Select an event":"No backend events available",
    "",
  ));
  attendeeApiEvents.forEach(item=>attendeeEventSelect.add(new Option(item.name,String(item.id))));
  if(attendeeApiEvents.some(item=>String(item.id)===selectedEvent))attendeeEventSelect.value=selectedEvent;
  attendeeEventSelect.disabled=attendeeEventsLoading||Boolean(attendeeEventsError)||attendeeApiEvents.length===0||attendeeSubmissionInProgress;
  eventFilter.replaceChildren(new Option("All events","all"));
  attendeeApiEvents.forEach(item=>eventFilter.add(new Option(item.name,String(item.id))));
  if(attendeeApiEvents.some(item=>String(item.id)===selectedFilter))eventFilter.value=selectedFilter;
  refreshAttendeeSubmitState();
}
async function loadAttendeeEvents(){
  const previousError=attendeeEventsError;
  attendeeEventsLoading=true;
  attendeeEventsError="";
  populateAttendeeEventSelectors();
  try{
    const response=await attendeeApiRequest("/events");
    if(!Array.isArray(response.data))throw new Error("The backend returned an invalid event list.");
    attendeeApiEvents=response.data.map(mapApiEvent);
  }catch(error){
    attendeeApiEvents=[];
    attendeeEventsError=error.message||"Backend events could not be loaded.";
    setAttendeeActionMessage(attendeeEventsError);
  }finally{
    attendeeEventsLoading=false;
    populateAttendeeEventSelectors();
    renderAttendees();
    if(previousError&&attendeeEventsError===""&&attendeeActionMessage.textContent===previousError)setAttendeeActionMessage("");
  }
}
async function loadAttendeesFromApi(){
  attendeeListLoading=true;
  attendeeListError="";
  renderAttendees();
  try{
    const response=await attendeeApiRequest("/attendees");
    if(!Array.isArray(response.data))throw new Error("The backend returned an invalid attendee list.");
    apiAttendeeRegistrations=response.data.map(mapApiAttendee);
    rebuildAttendeeRegistrations();
  }catch(error){
    attendeeListError=error.message||"Attendees could not be loaded from the backend.";
  }finally{
    attendeeListLoading=false;
    renderAttendees();
    renderAttendanceRecords();
  }
}
function renderAttendees(){
  const table=document.getElementById("attendeeTable"),searchInput=document.getElementById("attendeeSearchInput"),eventFilter=document.getElementById("attendeeEventFilter");
  const selectedEvent=eventFilter.value,term=searchInput.value.trim().toLowerCase();
  populateAttendeeEventSelectors();
  const eventId=eventFilter.value;
  const filtered=apiAttendeeRegistrations.filter(registration=>{
    const name=String(registration.fullName||""),email=String(registration.email||"");
    const matchesSearch=`${name} ${email}`.toLowerCase().includes(term);
    const matchesEvent=eventId==="all"||String(registration.eventId)===eventId;
    return matchesSearch&&matchesEvent;
  });
  document.getElementById("attendeeTotalCount").textContent=attendeeListLoading?"…":attendeeListError?"—":apiAttendeeRegistrations.length;
  table.replaceChildren();
  if(attendeeListLoading){
    table.innerHTML='<tr><td colspan="9" class="attendee-empty-state">Loading attendees from the backend…</td></tr>';
  }else if(attendeeListError){
    table.innerHTML=`<tr><td colspan="9" class="attendee-empty-state">${escapeHtml(attendeeListError)}</td></tr>`;
  }else if(!filtered.length){
    const message=apiAttendeeRegistrations.length?"No attendees match your search and event filter.":attendeeApiEvents.length?"No attendee registrations yet. Complete the form above to add one.":attendeeEventsLoading?"Waiting for backend events…":"No backend events are available. Add an event through the Event API before registering attendees.";
    table.innerHTML=`<tr><td colspan="9" class="attendee-empty-state">${message}</td></tr>`;
  }else filtered.forEach(registration=>{
    const event=attendeeApiEvents.find(item=>String(item.id)===String(registration.eventId));
    const eventName=registration.eventName||event?.name||"Event no longer available";
    const registrationDate=typeof registration.registrationDate==="string"&&validDateString(registration.registrationDate)?formatDate(registration.registrationDate):"Not provided";
    const status=registrationStatusLabel(registration);
    const row=document.createElement("tr");
    const cancelled=status==="Cancelled",databaseId=escapeHtml(registration.databaseId);
    row.innerHTML=`<td>${escapeHtml(registration.id||"Not available")}</td><td>${escapeHtml(registration.fullName||"Not provided")}</td><td>${escapeHtml(registration.email||"Not provided")}</td><td>${escapeHtml(registration.phone||"Not provided")}</td><td>${escapeHtml(eventName)}</td><td>${escapeHtml(registration.category||"Not provided")}</td><td>${escapeHtml(registrationDate)}</td><td><span class="status ${cancelled?"status-cancelled":"status-active"}">${status}</span></td><td><div class="action-buttons"><button class="action-btn view-btn" data-attendee-action="view" data-id="${databaseId}" title="View attendee details" aria-label="View ${escapeHtml(registration.fullName)}"><i class="fa-regular fa-eye"></i></button><button class="action-btn edit-btn" data-attendee-action="edit" data-id="${databaseId}" title="Edit attendee" aria-label="Edit ${escapeHtml(registration.fullName)}"><i class="fa-solid fa-pen"></i></button><button class="action-btn delete-btn" data-attendee-action="cancel" data-id="${databaseId}" title="${cancelled?"Registration cancelled":"Cancel registration"}" aria-label="Cancel registration for ${escapeHtml(registration.fullName||"attendee")}" ${cancelled?"disabled":""}><i class="fa-solid fa-ban"></i></button></div></td>`;
    table.appendChild(row);
  });
  document.getElementById("attendeeListSummary").textContent=attendeeListLoading?"Loading attendee records…":attendeeListError?"Attendee records unavailable":filtered.length?`Showing ${filtered.length} of ${apiAttendeeRegistrations.length} registrations`:`Showing 0 of ${apiAttendeeRegistrations.length} registrations`;
}
function renderDigitalTickets(){
  const grid=document.getElementById("digitalTicketsGrid");
  document.getElementById("ticketTotalCount").textContent=digitalTickets.length;
  grid.replaceChildren();
  if(!digitalTickets.length){
    grid.innerHTML=digitalTicketStorageUnavailable?'<p class="ticket-empty-state">Saved ticket data could not be read. Repair the stored data to display tickets safely.</p>':'<p class="ticket-empty-state">No digital tickets yet. Complete an attendee registration to generate a ticket.</p>';
  }else digitalTickets.forEach(ticket=>{
    if(!/^EVT\d+$/.test(String(ticket.ticketId||"")))return;
    const registrationDate=typeof ticket.registrationDate==="string"&&validDateString(ticket.registrationDate)?formatDate(ticket.registrationDate):"Not provided";
    const ticketId=String(ticket.ticketId);
    const card=document.createElement("article");
    card.className="digital-ticket-card";
    card.innerHTML=`<div class="ticket-card-banner"><span>EventSphere</span><span>Digital Ticket</span></div><div class="ticket-card-body"><div class="ticket-details"><span class="ticket-code">${escapeHtml(ticketId)}</span><h3>${escapeHtml(ticket.fullName||"Attendee")}</h3><p class="ticket-event-name">${escapeHtml(ticket.eventName||"Event unavailable")}</p><dl><div><dt>Registration ID</dt><dd>${escapeHtml(ticket.registrationId||"Not available")}</dd></div><div><dt>Email</dt><dd>${escapeHtml(ticket.email||"Not provided")}</dd></div>${ticket.phone?`<div><dt>Phone</dt><dd>${escapeHtml(ticket.phone)}</dd></div>`:""}<div><dt>Category</dt><dd>${escapeHtml(ticket.category||"Not provided")}</dd></div>${registrationDate!=="Not provided"?`<div><dt>Registration date</dt><dd>${escapeHtml(registrationDate)}</dd></div>`:""}</dl></div><div class="ticket-qr-wrap"><div class="ticket-qr" role="img" aria-label="QR code containing ticket ${escapeHtml(ticketId)}"></div></div></div>`;
    grid.appendChild(card);
    const qrTarget=card.querySelector(".ticket-qr");
    if(typeof QRCode==="function"){
      try{new QRCode(qrTarget,{text:ticketId,width:128,height:128,colorDark:"#102541",colorLight:"#ffffff",correctLevel:QRCode.CorrectLevel.M});}
      catch(error){console.error(`Unable to generate QR code for ${ticketId}:`,error);qrTarget.textContent="QR code unavailable";qrTarget.classList.add("ticket-qr-error");}
    }else{
      qrTarget.textContent="QR code library unavailable";
      qrTarget.classList.add("ticket-qr-error");
    }
  });
  const renderedCount=grid.querySelectorAll(".digital-ticket-card").length;
  if(digitalTickets.length&&!renderedCount)grid.innerHTML='<p class="ticket-empty-state">No valid ticket IDs are available to display.</p>';
  document.getElementById("ticketTableSummary").textContent=renderedCount?`Showing ${renderedCount} ticket${renderedCount===1?"":"s"}`:"Showing 0 tickets";
}
function renderAttendanceRecords(){
  const table=document.getElementById("attendanceTable");
  const activeRegistrations=attendeeRegistrations.filter(registration=>!isRegistrationCancelled(registration));
  const cancelledRegistrations=attendeeRegistrations.filter(isRegistrationCancelled);
  const activeRegistrationIds=new Set(activeRegistrations.map(registration=>String(registration.id)));
  const activeCheckedInIds=new Set(attendanceRecords.filter(record=>activeRegistrationIds.has(String(record.registrationId))).map(record=>String(record.registrationId)));
  const checkedInCount=activeCheckedInIds.size;
  const attendanceRate=activeRegistrations.length?Math.round(checkedInCount/activeRegistrations.length*100):0;
  document.getElementById("totalRegistrationCount").textContent=attendeeRegistrations.length;
  document.getElementById("activeRegistrationCount").textContent=activeRegistrations.length;
  document.getElementById("attendanceTotalCount").textContent=checkedInCount;
  document.getElementById("absentAttendeeCount").textContent=Math.max(0,activeRegistrations.length-checkedInCount);
  document.getElementById("cancelledRegistrationCount").textContent=cancelledRegistrations.length;
  document.getElementById("attendanceRate").textContent=`${attendanceRate}%`;
  document.getElementById("attendanceListCount").textContent=checkedInCount;
  table.replaceChildren();
  if(!attendanceRecords.length){
    table.innerHTML='<tr><td colspan="6" class="attendance-empty-state">No attendees have checked in yet. Enter a valid ticket ID above to record attendance.</td></tr>';
  }else attendanceRecords.forEach(record=>{
    const row=document.createElement("tr");
    const registration=attendeeRegistrations.find(item=>String(item.id)===String(record.registrationId));
    const cancelled=record.registrationStatus==="Cancelled"||isRegistrationCancelled(registration);
    row.innerHTML=`<td>${escapeHtml(record.ticketId)}</td><td>${escapeHtml(record.fullName)}</td><td>${escapeHtml(record.eventName)}</td><td>${escapeHtml(formatDate(record.checkInDate))}</td><td>${escapeHtml(record.checkInTime)}</td><td><span class="status status-active">${escapeHtml(record.status)}</span>${cancelled?'<span class="status status-cancelled">Registration cancelled</span>':""}</td>`;
    table.appendChild(row);
  });
  document.getElementById("attendanceListSummary").textContent=`Showing ${attendanceRecords.length} check-in${attendanceRecords.length===1?"":"s"}`;
}
function renderVendors(){
  const table=document.getElementById("vendorsTable");
  document.getElementById("vendorTotalCount").textContent=vendors.length;
  table.replaceChildren();
  if(!vendors.length){
    table.innerHTML='<tr><td colspan="9" class="vendor-empty-state">No vendors registered yet. Complete the form above to add a vendor.</td></tr>';
  }else vendors.forEach(vendor=>{
    const registrationDate=typeof vendor.registrationDate==="string"&&validDateString(vendor.registrationDate)?formatDate(vendor.registrationDate):"Not provided";
    const contractStatusClass={Pending:"status-planned",Active:"status-active",Completed:"status-completed"}[vendor.contractStatus]||"status-completed";
    const row=document.createElement("tr");
    row.innerHTML=`<td>${escapeHtml(vendor.id||"Not available")}</td><td>${escapeHtml(vendor.companyName||"Not provided")}</td><td>${escapeHtml(vendor.contactPerson||"Not provided")}</td><td>${escapeHtml(vendor.email||"Not provided")}</td><td>${escapeHtml(vendor.phone||"Not provided")}</td><td>${escapeHtml(vendor.serviceCategory||"Not provided")}</td><td><span class="status ${contractStatusClass}">${escapeHtml(vendor.contractStatus||"Not provided")}</span></td><td>${escapeHtml(registrationDate)}</td><td><button class="action-btn edit-btn" data-vendor-action="assign" data-id="${escapeHtml(vendor.id)}" title="Assign to event" aria-label="Assign ${escapeHtml(vendor.companyName||"vendor")} to event"><i class="fa-solid fa-calendar-plus"></i></button></td>`;
    table.appendChild(row);
  });
  document.getElementById("vendorsListSummary").textContent=`Showing ${vendors.length} vendor${vendors.length===1?"":"s"}`;
}
function populateVendorAssignmentSelectors(){
  const vendorSelect=vendorAssignmentForm.elements.vendorId,eventSelect=vendorAssignmentForm.elements.eventId;
  const selectedVendor=vendorSelect.value,selectedEvent=eventSelect.value;
  vendorSelect.replaceChildren(new Option("Select a vendor",""));
  vendors.forEach(vendor=>vendorSelect.add(new Option(`${vendor.companyName||"Unnamed vendor"} — ${vendor.serviceCategory||"Service"}`,String(vendor.id))));
  eventSelect.replaceChildren(new Option("Select an event",""));
  events.forEach(item=>eventSelect.add(new Option(`${item.name} (${item.id})`,String(item.id))));
  if(vendors.some(vendor=>String(vendor.id)===selectedVendor))vendorSelect.value=selectedVendor;
  if(events.some(item=>String(item.id)===selectedEvent))eventSelect.value=selectedEvent;
}
function renderVendorAssignments(){
  const table=document.getElementById("vendorAssignmentsTable");
  populateVendorAssignmentSelectors();
  document.getElementById("vendorAssignmentTotalCount").textContent=vendorAssignments.length;
  table.replaceChildren();
  if(!vendorAssignments.length){
    table.innerHTML='<tr><td colspan="9" class="vendor-assignment-empty-state">No vendor assignments yet. Choose a vendor and event above to create an assignment.</td></tr>';
  }else vendorAssignments.forEach(assignment=>{
    const vendor=vendors.find(item=>String(item.id)===String(assignment.vendorId));
    const event=events.find(item=>String(item.id)===String(assignment.eventId));
    const status=vendor?.contractStatus||"Vendor unavailable";
    const statusClass=status==="Active"?"status-active":status==="Pending"?"status-planned":status==="Completed"?"status-completed":"status-cancelled";
    const assignmentDate=validDateString(assignment.assignmentDate)?formatDate(assignment.assignmentDate):"Not provided";
    const eventDate=event&&validDateString(event.date)?formatDate(event.date):"Not available";
    const row=document.createElement("tr");
    row.innerHTML=`<td>${escapeHtml(assignment.id)}</td><td>${escapeHtml(vendor?.companyName||"Vendor no longer available")}</td><td>${escapeHtml(vendor?.serviceCategory||"Not available")}</td><td>${escapeHtml(event?.name||"Event no longer available")}</td><td>${escapeHtml(eventDate)}</td><td><span class="status ${statusClass}">${escapeHtml(status)}</span></td><td>${escapeHtml(assignment.notes||"—")}</td><td>${escapeHtml(assignmentDate)}</td><td><button class="action-btn view-btn" data-vendor-assignment-action="view" data-id="${escapeHtml(assignment.id)}" title="View assignment details" aria-label="View assignment ${escapeHtml(assignment.id)}"><i class="fa-regular fa-eye"></i></button></td>`;
    table.appendChild(row);
  });
  document.getElementById("vendorAssignmentsSummary").textContent=`Showing ${vendorAssignments.length} assignment${vendorAssignments.length===1?"":"s"}`;
}
function formData(form) {
  const data = Object.fromEntries(new FormData(form).entries());
  data.name = data.name.trim(); data.type = data.type.trim();
  data.attendees = Number(data.attendees); data.budget = Number(data.budget);
  data.description = data.description.trim();
  return data;
}
function validateForm(form, data) {
  const error = form.querySelector(".form-error");
  const message = (() => {
    for (const name of ["name","type","date","startTime","endTime","venueId","attendees","budget","status","description"]) {
      const labels = {name:"event name",type:"event type",date:"event date",startTime:"start time",endTime:"end time",venueId:"venue",attendees:"expected attendee count"};
      if (!String(data[name] ?? "").trim()) return `Please complete the ${labels[name] || name} field.`;
    }
    if (!Number.isInteger(data.attendees) || data.attendees < 0) return "Expected attendees must be a whole number of zero or more.";
    if (!Number.isFinite(data.budget) || data.budget < 0) return "Budget must be a valid number of zero or more.";
    const date = new Date(`${data.date}T00:00:00`);
    const [year, month, day] = data.date.split("-").map(Number);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date) || Number.isNaN(date.getTime()) || date.getFullYear() !== year || date.getMonth() + 1 !== month || date.getDate() !== day) return "Enter a valid event date.";
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(data.startTime) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(data.endTime)) return "Enter valid start and end times.";
    if (data.endTime <= data.startTime) return "End time must be later than start time.";
    if (!["Planned","Active","Completed","Cancelled"].includes(data.status)) return "Choose a valid event status.";
    const venue = venues.find(item => item.id === data.venueId);
    if (!venue) return "Choose a valid venue.";
    if (data.attendees > Number(venue.capacity)) return `${venue.name} can accommodate up to ${Number(venue.capacity).toLocaleString("en-IN")} attendees.`;
    if (!["Cancelled","Completed"].includes(data.status)) {
      const conflict = bookingConflict(venue.id,data.date,data.startTime,data.endTime,Number(form.elements.id?.value) || null);
      if (conflict) return `Venue Conflict: ${venue.name} is already booked during this time.`;
    }
    if (form.elements.id?.value) {
      const resourceConflict=eventAllocationScheduleError(form.elements.id.value,data.date,data.startTime,data.endTime,data.status);
      if(resourceConflict)return resourceConflict;
    }
    return "";
  })();
  error.textContent = message;
  return !message;
}
function resetAddForm() { addForm.reset(); addForm.querySelector(".form-error").textContent = ""; }
function closeEdit() { editForm.reset(); editForm.querySelector(".form-error").textContent = ""; document.getElementById("editPanel").classList.add("hidden"); }
function openEdit(event) {
  editForm.elements.id.value = event.id;
  ["name","type","date","startTime","endTime","venueId","attendees","budget","status","description"].forEach(key => editForm.elements[key].value = event[key] ?? "");
  editForm.querySelector(".form-error").textContent = "";
  updateVenueInfo(editForm);
  document.getElementById("editPanel").classList.remove("hidden");
  document.getElementById("editPanel").scrollIntoView({behavior:"smooth",block:"nearest"});
}
function clearVenueForm(form) { form.reset(); form.querySelector(".form-error").textContent = ""; }
function closeVenueEdit() { clearVenueForm(editVenueForm); document.getElementById("editVenuePanel").classList.add("hidden"); }
function venueFormData(form) {
  const data = Object.fromEntries(new FormData(form).entries());
  data.name = data.name.trim(); data.location = data.location.trim(); data.description = data.description.trim();
  data.capacity = Number(data.capacity); data.costPerDay = Number(data.costPerDay);
  return data;
}
function validateVenueForm(form, data, editing = false) {
  let message = "";
  if (!data.name) message = "Venue name is required.";
  else if (!data.location) message = "Venue location is required.";
  else if (!Number.isInteger(data.capacity) || data.capacity <= 0) message = "Capacity must be a positive whole number.";
  else if (!Number.isFinite(data.costPerDay) || data.costPerDay < 0) message = "Cost per day must be zero or more.";
  else if (!data.description) message = "Venue description is required.";
  else if (editing) {
    const overCapacity = events.find(event => event.venueId === data.id && event.date >= dateToday() && !["Cancelled","Completed"].includes(event.status) && Number(event.attendees) > data.capacity);
    if (overCapacity) message = `Capacity cannot be lower than ${overCapacity.name}'s ${Number(overCapacity.attendees).toLocaleString("en-IN")} attendees.`;
  }
  form.querySelector(".form-error").textContent = message;
  return !message;
}
function openVenueEdit(venue) {
  ["id","name","location","capacity","costPerDay","description"].forEach(key => editVenueForm.elements[key].value = venue[key] ?? "");
  editVenueForm.querySelector(".form-error").textContent = "";
  document.getElementById("editVenuePanel").classList.remove("hidden");
  document.getElementById("editVenuePanel").scrollIntoView({behavior:"smooth",block:"nearest"});
}
function nextVenueId() {
  let number=nextVenueNumber,candidate=`V${String(number).padStart(3,"0")}`;
  while(venues.some(venue=>venue.id===candidate))candidate=`V${String(++number).padStart(3,"0")}`;
  nextVenueNumber=number+1;try{localStorage.setItem("eventsphere.venueNextId",String(nextVenueNumber));}catch{}
  return candidate;
}
function viewVenue(venue) {
  document.querySelector("#detailsDialog .dialog-heading h2").textContent = "Venue Details";
  document.getElementById("detailsContent").innerHTML = `<div class="details-body"><div class="detail-item"><span>Venue ID</span><strong>${escapeHtml(venue.id)}</strong></div><div class="detail-item"><span>Venue name</span><strong>${escapeHtml(venue.name)}</strong></div><div class="detail-item"><span>Location</span><strong>${escapeHtml(venue.location)}</strong></div><div class="detail-item"><span>Capacity</span><strong>${Number(venue.capacity).toLocaleString("en-IN")}</strong></div><div class="detail-item"><span>Cost per day</span><strong>₹${money(venue.costPerDay)}</strong></div><div class="detail-item"><span>Availability</span><strong><span class="status status-${venueAvailability(venue).toLowerCase()}">${venueAvailability(venue)}</span></strong></div><div class="detail-description"><strong>Description</strong><p>${escapeHtml(venue.description)}</p></div></div>`;
  document.getElementById("detailsDialog").showModal();
}
function resourceFormData(form) {
  const data=Object.fromEntries(new FormData(form).entries());
  data.name=data.name.trim(); data.description=data.description.trim();
  data.totalQuantity=Number(data.totalQuantity);
  return data;
}
function validateResourceForm(form,data,editing=false) {
  let message="";
  if(!data.name)message="Resource name is required.";
  else if(!RESOURCE_TYPES.includes(data.type))message="Choose a valid resource type.";
  else if(!Number.isInteger(data.totalQuantity)||data.totalQuantity<=0)message="Total quantity must be a positive whole number.";
  else if(!["Available","Unavailable"].includes(data.status))message="Choose a valid resource status.";
  else if(!data.description)message="Resource description is required.";
  else if(editing&&data.totalQuantity<peakAllocated(data.id))message=`Quantity cannot be lower than the ${peakAllocated(data.id)} units currently allocated at the same time.`;
  form.querySelector(".form-error").textContent=message;
  return !message;
}
function nextResourceId() {
  let n=nextResourceNumber;
  let id=`R${String(n).padStart(3,"0")}`;
  while(resources.some(item=>item.id===id))id=`R${String(++n).padStart(3,"0")}`;
  nextResourceNumber=n+1;try{localStorage.setItem("eventsphere.resourceNextId",String(nextResourceNumber));}catch{}
  return id;
}
function nextAllocationId() {
  let id=`A${String(nextAllocationNumber).padStart(3,"0")}`;
  while(allocations.some(item=>String(item.id)===id))id=`A${String(++nextAllocationNumber).padStart(3,"0")}`;
  nextAllocationNumber++;try{localStorage.setItem("eventsphere.allocationNextId",String(nextAllocationNumber));}catch{}
  return id;
}
function clearResourceForm(form) { form.reset(); form.querySelector(".form-error").textContent=""; }
function closeResourceEdit() { clearResourceForm(editResourceForm); document.getElementById("editResourcePanel").classList.add("hidden"); }
function openResourceEdit(resource) {
  ["id","name","type","totalQuantity","status","description"].forEach(key=>editResourceForm.elements[key].value=resource[key]??"");
  editResourceForm.querySelector(".form-error").textContent="";
  document.getElementById("editResourcePanel").classList.remove("hidden");
  document.getElementById("editResourcePanel").scrollIntoView({behavior:"smooth",block:"nearest"});
}
function viewResource(resource) {
  document.querySelector("#detailsDialog .dialog-heading h2").textContent="Resource Details";
  const activity=allocations.filter(item=>item.resourceId===resource.id).map(item=>{
    const event=allocationEvent(item);
    return `<p>${escapeHtml(event?.name||item.eventName||"Deleted event")}: ${Number(item.quantity)} · ${formatDate(item.date)} ${escapeHtml(item.startTime)}–${escapeHtml(item.endTime)} · ${escapeHtml(item.status)}</p>`;
  }).join("")||"<p>No allocation history.</p>";
  document.getElementById("detailsContent").innerHTML=`<div class="details-body"><div class="detail-item"><span>Resource ID</span><strong>${escapeHtml(resource.id)}</strong></div><div class="detail-item"><span>Resource name</span><strong>${escapeHtml(resource.name)}</strong></div><div class="detail-item"><span>Type</span><strong>${escapeHtml(resource.type)}</strong></div><div class="detail-item"><span>Total quantity</span><strong>${Number(resource.totalQuantity).toLocaleString("en-IN")}</strong></div><div class="detail-item"><span>Peak allocated</span><strong>${peakAllocated(resource.id).toLocaleString("en-IN")}</strong></div><div class="detail-item"><span>Available quantity</span><strong>${resourceAvailable(resource).toLocaleString("en-IN")}</strong></div><div class="detail-item"><span>Status</span><strong><span class="status status-${resourceState(resource).toLowerCase().replace(" ","-")}">${resourceState(resource)}</span></strong></div><div class="detail-description"><strong>Description</strong><p>${escapeHtml(resource.description)}</p><strong>Allocation history</strong>${activity}</div></div>`;
  document.getElementById("detailsDialog").showModal();
}
function allocationFormError(message) { allocationForm.querySelector(".form-error").textContent=message; }
function validateAllocation(data) {
  if(!data.eventId)return "Select an event.";
  if(!data.resourceId)return "Select a resource.";
  if(!Number.isInteger(data.quantity)||data.quantity<=0)return "Requested quantity must be a positive whole number.";
  const {event,resource,available,peak}=allocationSlot(data.eventId,data.resourceId,data.id);
  if(!event)return "Select an existing event.";
  if(!resource)return "Select an existing resource.";
  if(!validDateString(event.date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(event.startTime)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(event.endTime)||event.endTime<=event.startTime)return "The selected event needs a valid date, start time, and later end time before resources can be allocated.";
  if(["Cancelled","Completed"].includes(event.status))return "Resources cannot be allocated to a cancelled or completed event.";
  if(resource.status==="Unavailable")return `${resource.name} is marked unavailable.`;
  if(data.quantity>available)return peak>0?`${resource.name} already allocated during this period.`:`Only ${available} ${resource.name} available for this event time.`;
  const duplicate=data.id&&allocations.find(item=>item.status==="Allocated"&&String(item.id)!==String(data.id)&&String(item.eventId)===String(data.eventId)&&item.resourceId===data.resourceId);
  if(duplicate)return "This event already has an allocation for that resource. Edit the existing allocation to combine quantities.";
  return "";
}
function allocationFormData() {
  return {id:allocationForm.elements.id.value,eventId:allocationForm.elements.eventId.value,resourceId:allocationForm.elements.resourceId.value,quantity:Number(allocationForm.elements.quantity.value)};
}
function beginAllocationEdit(allocation) {
  syncAllocationSelectors();
  allocationForm.elements.id.value=allocation.id;
  allocationForm.elements.eventId.value=String(allocation.eventId);
  allocationForm.elements.resourceId.value=allocation.resourceId;
  allocationForm.elements.quantity.value=allocation.quantity;
  document.getElementById("saveAllocationBtn").textContent="Update Allocation";
  document.getElementById("cancelAllocationEdit").classList.remove("hidden");
  allocationFormError(""); updateAllocationSchedule();
  document.getElementById("allocationPanel").scrollIntoView({behavior:"smooth",block:"nearest"});
}
function resetAllocationForm() {
  allocationForm.reset(); allocationForm.elements.id.value="";
  document.getElementById("saveAllocationBtn").textContent="Allocate Resource";
  document.getElementById("cancelAllocationEdit").classList.add("hidden");
  allocationFormError(""); syncAllocationSelectors();
}
function viewDetails(event) {
  document.querySelector("#detailsDialog .dialog-heading h2").textContent = "Event Details";
  document.getElementById("detailsContent").innerHTML = `<div class="details-body"><div class="detail-item"><span>Event ID</span><strong>${escapeHtml(event.id)}</strong></div><div class="detail-item"><span>Event name</span><strong>${escapeHtml(event.name)}</strong></div><div class="detail-item"><span>Event type</span><strong>${escapeHtml(event.type)}</strong></div><div class="detail-item"><span>Date</span><strong>${formatDate(event.date)}</strong></div><div class="detail-item"><span>Start time</span><strong>${escapeHtml(event.startTime)}</strong></div><div class="detail-item"><span>End time</span><strong>${escapeHtml(event.endTime)}</strong></div><div class="detail-item"><span>Venue</span><strong>${escapeHtml(venues.find(item => String(item.id) === String(event.venueId))?.name || event.venueName || "Not assigned")}</strong></div><div class="detail-item"><span>Status</span><strong><span class="status ${statusClass(event.status)}">${escapeHtml(event.status)}</span></strong></div><div class="detail-item"><span>Expected attendees</span><strong>${Number(event.attendees).toLocaleString("en-IN")}</strong></div><div class="detail-item"><span>Budget</span><strong>₹${money(event.budget)}</strong></div><div class="detail-description"><strong>Description</strong><p>${escapeHtml(event.description)}</p></div></div>`;
  const assigned=allocations.filter(item=>String(item.eventId)===String(event.id)&&item.status==="Allocated");
  const allocationMarkup=assigned.length?`<div class="detail-description"><strong>Allocated resources</strong><ul>${assigned.map(item=>{const resource=resources.find(value=>value.id===item.resourceId);return `<li>${escapeHtml(resource?.name||item.resourceName||"Resource")}: ${Number(item.quantity)} allocated</li>`;}).join("")}</ul></div>`:"";
  const details=document.getElementById("detailsContent");
  details.innerHTML=details.innerHTML.replace('<div class="detail-description">',`${allocationMarkup}<div class="detail-description">`);
  document.getElementById("detailsDialog").showModal();
}
addForm.addEventListener("submit", async event => {
  event.preventDefault(); const data = formData(addForm);
  if (!validateForm(addForm, data)) return;
  const submit=addForm.querySelector("button[type='submit']");submit.disabled=true;
  try{
    const saved=await saveEventToBackend(data),created=mapBackendEvent(saved,data);backendEventIds.add(String(created.id));events.push(created);
    if(!["Cancelled","Completed"].includes(created.status)){schedules.push({eventId:created.id,status:"Confirmed"});persistSchedules();}
    persistEvents();currentPage=Math.ceil(filteredEvents().length/pageSize)||1;render();resetAddForm();showToast("Event created and connected to analytics.");
  }catch(error){addForm.querySelector(".form-error").textContent=error.message||"The backend could not save this event.";}
  finally{submit.disabled=false;}
});
addForm.addEventListener("reset", () => setTimeout(() => { addForm.querySelector(".form-error").textContent = ""; }, 0));
addVenueForm.addEventListener("submit", async event => {
  event.preventDefault(); const data = venueFormData(addVenueForm);
  if (!validateVenueForm(addVenueForm,data)) return;
  const id = nextVenueId();
  if (venues.some(venue => venue.id === id)) { addVenueForm.querySelector(".form-error").textContent = "A venue with this ID already exists."; return; }
  const submit=addVenueForm.querySelector("button[type='submit']");submit.disabled=true;
  try{const response=await financeApiRequest("/venues",{method:"POST",body:JSON.stringify({venue_name:data.name,location:data.location,capacity:data.capacity,availability_status:"Available"})});venues.push({id,...data,apiId:Number(response.data.id),availability:response.data.availability_status});persistVenues();render();clearVenueForm(addVenueForm);showToast("Venue saved to the backend and availability reports.");}
  catch(error){addVenueForm.querySelector(".form-error").textContent=error.message||"The backend could not save this venue.";}
  finally{submit.disabled=false;}
});
addVenueForm.addEventListener("reset", () => setTimeout(() => { addVenueForm.querySelector(".form-error").textContent = ""; },0));
editVenueForm.addEventListener("submit", async event => {
  event.preventDefault(); const data = venueFormData(editVenueForm);
  if (!validateVenueForm(editVenueForm,data,true)) return;
  const id = data.id;
  if (!venues.some(venue => venue.id === id)) { showToast("This venue could not be found."); return; }
  const current=venues.find(venue=>venue.id===id),submit=editVenueForm.querySelector("button[type='submit']");submit.disabled=true;
  try{if(current.apiId)await financeApiRequest(`/venues/${current.apiId}`,{method:"PUT",body:JSON.stringify({venue_name:data.name,location:data.location,capacity:data.capacity,availability_status:current.availability||"Available"})});venues=venues.map(venue=>venue.id===id?{...venue,...data,id}:venue);persistVenues();render();closeVenueEdit();showToast("Venue updated; booking and utilization checks use the backend record.");}
  catch(error){editVenueForm.querySelector(".form-error").textContent=error.message||"The backend could not update this venue.";}
  finally{submit.disabled=false;}
});
document.getElementById("cancelVenueEdit").addEventListener("click",closeVenueEdit);
addResourceForm.addEventListener("submit",async event=>{
  event.preventDefault();const data=resourceFormData(addResourceForm);
  if(!validateResourceForm(addResourceForm,data))return;
  const id=nextResourceId();
  if(resources.some(item=>item.id===id)){addResourceForm.querySelector(".form-error").textContent="A resource with this ID already exists.";return;}
  const submit=addResourceForm.querySelector("button[type='submit']");submit.disabled=true;
  try{const response=await financeApiRequest("/resources",{method:"POST",body:JSON.stringify({resource_name:data.name,category:data.type,total_quantity:data.totalQuantity,availability_status:data.status})});resources.push({id,...data,apiId:Number(response.data.id),availableQuantity:data.totalQuantity});persistResources();render();clearResourceForm(addResourceForm);showToast("Resource saved to the backend and utilization reports.");}
  catch(error){addResourceForm.querySelector(".form-error").textContent=error.message||"The backend could not save this resource.";}
  finally{submit.disabled=false;}
});
addResourceForm.addEventListener("reset",()=>setTimeout(()=>{addResourceForm.querySelector(".form-error").textContent="";},0));
editResourceForm.addEventListener("submit",async event=>{
  event.preventDefault();const data=resourceFormData(editResourceForm);
  if(!validateResourceForm(editResourceForm,data,true))return;
  const id=data.id;
  if(!resources.some(item=>item.id===id)){showToast("This resource could not be found.");return;}
  const current=resources.find(item=>item.id===id),submit=editResourceForm.querySelector("button[type='submit']");submit.disabled=true;
  try{if(current.apiId)await financeApiRequest(`/resources/${current.apiId}`,{method:"PUT",body:JSON.stringify({resource_name:data.name,category:data.type,total_quantity:data.totalQuantity,availability_status:data.status})});resources=resources.map(item=>item.id===id?{...item,...data,id,availableQuantity:resourceAvailable({...item,...data})}:item);persistResources();render();closeResourceEdit();showToast("Resource updated; availability and utilization use the backend record.");}
  catch(error){editResourceForm.querySelector(".form-error").textContent=error.message||"The backend could not update this resource.";}
  finally{submit.disabled=false;}
});
document.getElementById("cancelResourceEdit").addEventListener("click",closeResourceEdit);
allocationForm.addEventListener("submit",async event=>{
  event.preventDefault();const data=allocationFormData();
  const error=validateAllocation(data);if(error){allocationFormError(error);return;}
  const {event:selectedEvent,resource}=allocationSlot(data.eventId,data.resourceId,data.id);
  const schedule={date:selectedEvent.date,startTime:selectedEvent.startTime,endTime:selectedEvent.endTime};
  if(backendEventIds.has(String(selectedEvent.id))&&resource.apiId){
    const submit=document.getElementById("saveAllocationBtn");submit.disabled=true;
    try{
      let response,existingApi=allocations.find(item=>item.status==="Allocated"&&String(item.id).startsWith("API-A")&&String(item.eventId)===String(selectedEvent.id)&&Number(item.resourceId)===Number(resource.id)&&(!data.id||String(item.id)!==String(data.id)));
      if(data.id&&String(data.id).startsWith("API-A"))response=await financeApiRequest(`/resources/assignments/${String(data.id).slice(5)}`,{method:"PUT",body:JSON.stringify({event_id:Number(selectedEvent.id),resource_id:Number(resource.apiId),quantity:Number(data.quantity)})});
      else if(existingApi)response=await financeApiRequest(`/resources/assignments/${String(existingApi.id).slice(5)}`,{method:"PUT",body:JSON.stringify({event_id:Number(selectedEvent.id),resource_id:Number(resource.apiId),quantity:Number(existingApi.quantity)+Number(data.quantity)})});
      else response=await financeApiRequest("/resources/assignments",{method:"POST",body:JSON.stringify({event_id:Number(selectedEvent.id),resource_id:Number(resource.apiId),quantity:Number(data.quantity)})});
      const result=response.data,apiId=String(result.assignmentId),allocation={id:`API-A${apiId}`,eventId:selectedEvent.id,eventName:selectedEvent.name,resourceId:resource.id,resourceName:resource.name,quantity:Number(result.quantity),...schedule,status:"Allocated"};
      if(existingApi)allocations=allocations.map(item=>String(item.id)===String(existingApi.id)?allocation:item);
      else if(data.id)allocations=allocations.map(item=>String(item.id)===String(data.id)?allocation:item);
      else allocations.push(allocation);
      backendAssignmentIds.add(apiId);persistAllocations();render();resetAllocationForm();showToast("Resource assignment saved and availability analytics refreshed.");
    }catch(error){allocationFormError(error.message||"The backend could not save this assignment.");}
    finally{submit.disabled=false;}
    return;
  }
  if(data.id){
    allocations=allocations.map(item=>String(item.id)===String(data.id)?{...item,eventId:selectedEvent.id,resourceId:resource.id,quantity:data.quantity,...schedule,status:"Allocated",eventName:selectedEvent.name,resourceName:resource.name}:item);
    showToast("Allocation updated successfully.");
  }else{
    const duplicate=allocations.find(item=>item.status==="Allocated"&&String(item.eventId)===String(selectedEvent.id)&&item.resourceId===resource.id);
    if(duplicate){duplicate.quantity=Number(duplicate.quantity)+data.quantity;Object.assign(duplicate,schedule,{eventName:selectedEvent.name,resourceName:resource.name});}
    else allocations.push({id:nextAllocationId(),eventId:selectedEvent.id,eventName:selectedEvent.name,resourceId:resource.id,resourceName:resource.name,quantity:data.quantity,...schedule,status:"Allocated"});
    showToast("Resource allocated successfully.");
  }
  persistAllocations();render();resetAllocationForm();
});
document.getElementById("cancelAllocationEdit").addEventListener("click",resetAllocationForm);
allocationForm.elements.eventId.addEventListener("change",updateAllocationSchedule);
allocationForm.elements.resourceId.addEventListener("change",updateAllocationSchedule);
allocationForm.elements.quantity.addEventListener("input",updateAllocationSchedule);
document.getElementById("resourceTypeFilter").addEventListener("change",()=>{currentResourcePage=1;renderResources();});
document.getElementById("resourceAvailabilityFilter").addEventListener("change",()=>{currentResourcePage=1;renderResources();});
document.getElementById("refreshResourceUtilization").addEventListener("click",()=>void loadResourceUtilizationDashboard());
["resourceUtilFrom","resourceUtilTo","resourceUtilEventFilter"].forEach(id=>document.getElementById(id).addEventListener("change",onResourceUtilizationFiltersChanged));
document.getElementById("allocationStatusFilter").addEventListener("change",renderAllocationHistory);
document.getElementById("prevResourcePage").addEventListener("click",()=>{currentResourcePage=Math.max(1,currentResourcePage-1);renderResources();});
document.getElementById("nextResourcePage").addEventListener("click",()=>{currentResourcePage++;renderResources();});
document.getElementById("addResourceBtn").addEventListener("click",()=>{document.getElementById("addResourcePanel").scrollIntoView({behavior:"smooth",block:"center"});addResourceForm.elements.name.focus();});
document.querySelectorAll("[data-close-resource]").forEach(button=>button.addEventListener("click",()=>{
  if(button.dataset.closeResource==="editResourcePanel")closeResourceEdit();else clearResourceForm(addResourceForm);
}));
editForm.addEventListener("submit", async event => {
  event.preventDefault(); const data = formData(editForm);
  if (!validateForm(editForm, data)) return;
  const id = Number(data.id);
  if (!events.some(item => item.id === id)) { showToast("This event could not be found."); return; }
  const submit=editForm.querySelector("button[type='submit']");submit.disabled=true;
  try{
    const saved=await saveEventToBackend(data,id),oldId=id,newId=Number(saved.id),updated=mapBackendEvent(saved,{...events.find(item=>item.id===id),...data,id:newId});
    backendEventIds.add(String(newId));
    if(newId!==oldId){schedules=schedules.map(item=>String(item.eventId)===String(oldId)?{...item,eventId:newId}:item);allocations=allocations.map(item=>String(item.eventId)===String(oldId)?{...item,eventId:newId}:item);}
    events=events.map(item=>item.id===oldId?updated:item);
    const existingSchedule=scheduleForEvent(newId);
    if(existingSchedule){existingSchedule.status=["Cancelled","Completed"].includes(data.status)?"Cancelled":"Confirmed";}else if(!["Cancelled","Completed"].includes(data.status))schedules.push({eventId:newId,status:"Confirmed"});
    allocations=allocations.map(item=>String(item.eventId)===String(newId)?{...item,date:data.date,startTime:data.startTime,endTime:data.endTime,status:["Cancelled","Completed"].includes(data.status)?"Cancelled":item.status}:item);
    persistEvents();persistSchedules();persistAllocations();render();closeEdit();showToast("Event updated in the backend; analytics will use the saved record.");
  }catch(error){editForm.querySelector(".form-error").textContent=error.message||"The backend could not update this event.";}
  finally{submit.disabled=false;}
});
document.getElementById("cancelEdit").addEventListener("click", closeEdit);
document.getElementById("addEventBtn").addEventListener("click", () => { document.getElementById("addPanel").scrollIntoView({behavior:"smooth",block:"center"}); addForm.elements.name.focus(); });
document.querySelectorAll("[data-close]").forEach(button => button.addEventListener("click", () => {
  if (button.dataset.close === "editPanel") closeEdit(); else resetAddForm();
}));
tableBody.addEventListener("click", async event => {
  const button = event.target.closest("button[data-action]"); if (!button) return;
  const item = events.find(entry => entry.id === Number(button.dataset.id)); if (!item) return;
  if (button.dataset.action === "view") viewDetails(item);
  if (button.dataset.action === "edit") openEdit(item);
  const linkedVendorAssignments=button.dataset.action==="delete"?vendorAssignments.filter(assignment=>String(assignment.eventId)===String(item.id)).length:0;
  const assignmentWarning=linkedVendorAssignments?` ${linkedVendorAssignments} linked vendor assignment${linkedVendorAssignments===1?" will":"s will"} also be removed.`:"";
  if (button.dataset.action === "delete" && confirm(`Delete "${item.name}"?${assignmentWarning} This action cannot be undone.`)) {
    if(backendEventIds.has(String(item.id))){try{await financeApiRequest(`/events/${encodeURIComponent(item.id)}`,{method:"DELETE"});backendEventIds.delete(String(item.id));}catch(error){showToast(error.message||"The event could not be deleted from the backend.");return;}}
    try {
      const previousAssignmentStorage=localStorage.getItem(VENDOR_ASSIGNMENT_STORAGE_KEY);
      if(!hasValidVendorAssignmentStore(previousAssignmentStorage)){
        showToast("Cannot delete this event safely because saved vendor assignments are malformed.");
        return;
      }
      const latestAssignments=parseVendorAssignments(previousAssignmentStorage);
      const remainingAssignments=latestAssignments.filter(assignment=>String(assignment.eventId)!==String(item.id));
      if(remainingAssignments.length!==latestAssignments.length){
        localStorage.setItem(VENDOR_ASSIGNMENT_STORAGE_KEY,JSON.stringify(remainingAssignments));
        vendorAssignments=remainingAssignments;
      }
    } catch(error) {
      console.error("Unable to preserve vendor assignment consistency while deleting event:",error);
      showToast("Cannot delete this event because its vendor assignments could not be updated.");
      return;
    }
    allocations=allocations.map(allocation=>String(allocation.eventId)===String(item.id)?{...allocation,eventName:item.name,status:"Cancelled"}:allocation);
    events = events.filter(entry => entry.id !== item.id);schedules=schedules.filter(schedule=>String(schedule.eventId)!==String(item.id));persistSchedules(); persistEvents(); persistAllocations(); render(); showToast("Event deleted successfully.");
  }
});
venueTableBody.addEventListener("click", async event => {
  const button = event.target.closest("button[data-venue-action]"); if (!button) return;
  const venue = venues.find(item => item.id === button.dataset.id); if (!venue) return;
  if (button.dataset.venueAction === "view") viewVenue(venue);
  if (button.dataset.venueAction === "edit") openVenueEdit(venue);
  if (button.dataset.venueAction === "delete") {
    const protectedBooking = events.find(item => item.venueId === venue.id && item.date >= dateToday() && !["Cancelled","Completed"].includes(item.status) && scheduleForEvent(item.id)?.status!=="Cancelled");
    if (protectedBooking) { showToast(`Cannot delete ${venue.name}: ${protectedBooking.name} has a scheduled booking.`); return; }
    if (confirm(`Delete venue "${venue.name}"?`)) {
      if(venue.apiId){try{await financeApiRequest(`/venues/${venue.apiId}`,{method:"DELETE"});}catch(error){showToast(error.message||"The venue could not be deleted from the backend.");return;}}
      venues = venues.filter(item => item.id !== venue.id);
      let referencesChanged = false;
      events = events.map(item => { if (item.venueId === venue.id) { referencesChanged = true; return {...item,venueId:""}; } return item; });
      persistVenues(); if (referencesChanged) persistEvents(); render(); showToast("Venue deleted successfully.");
    }
  }
});
resourceTableBody.addEventListener("click",async event=>{
  const button=event.target.closest("button[data-resource-action]");if(!button)return;
  const resource=resources.find(item=>item.id===button.dataset.id);if(!resource)return;
  if(button.dataset.resourceAction==="view")viewResource(resource);
  if(button.dataset.resourceAction==="edit")openResourceEdit(resource);
  if(button.dataset.resourceAction==="delete"){
    if(activeResourceAllocations(resource.id).length){showToast(`Cannot delete ${resource.name} while it has active allocations. Cancel those allocations first.`);return;}
    if(confirm(`Delete resource "${resource.name}"?`)){
      if(resource.apiId){try{await financeApiRequest(`/resources/${resource.apiId}`,{method:"DELETE"});}catch(error){showToast(error.message||"The resource could not be deleted from the backend.");return;}}
      allocations=allocations.map(item=>item.resourceId===resource.id?{...item,resourceName:resource.name,resourceType:resource.type,resourceId:""}:item);
      resources=resources.filter(item=>item.id!==resource.id);persistAllocations();persistResources();render();showToast("Resource deleted successfully.");
    }
  }
});
allocationTableBody.addEventListener("click",async event=>{
  const button=event.target.closest("button[data-allocation-action]");if(!button)return;
  const allocation=allocations.find(item=>String(item.id)===String(button.dataset.id));if(!allocation)return;
  if(button.dataset.allocationAction==="edit")beginAllocationEdit(allocation);
  if(button.dataset.allocationAction==="cancel"&&confirm("Cancel this resource allocation? The quantity will be released.")){
    if(String(allocation.id).startsWith("API-A")){try{await financeApiRequest(`/resources/assignments/${String(allocation.id).slice(5)}/cancel`,{method:"PUT",body:JSON.stringify({})});}catch(error){showToast(error.message||"The allocation could not be cancelled on the backend.");return;}}
    allocation.status="Cancelled";persistAllocations();render();showToast("Allocation cancelled; quantity released.");
  }
  if(button.dataset.allocationAction==="delete"&&confirm("Delete this allocation record?")){
    if(String(allocation.id).startsWith("API-A")){try{await financeApiRequest(`/resources/assignments/${String(allocation.id).slice(5)}/cancel`,{method:"PUT",body:JSON.stringify({})});}catch(error){showToast(error.message||"The allocation could not be cancelled on the backend.");return;}}
    allocations=allocations.filter(item=>String(item.id)!==String(allocation.id));persistAllocations();render();showToast("Allocation record deleted.");
  }
});
function openScheduleEdit(event){
  scheduleForm.reset();scheduleForm.elements.originalEventId.value=String(event.id);scheduleForm.elements.eventId.value=String(event.id);scheduleForm.elements.date.value=event.date||"";scheduleForm.elements.startTime.value=event.startTime||"";scheduleForm.elements.endTime.value=event.endTime||"";scheduleForm.elements.attendees.value=event.attendees??"";scheduleForm.elements.venueId.value=event.venueId||"";scheduleForm.elements.eventId.disabled=true;document.getElementById("scheduleFormTitle").textContent="Edit Schedule";document.getElementById("confirmSchedule").textContent="Update Schedule";document.getElementById("scheduleError").textContent="";const old=new Map(allocations.filter(item=>String(item.eventId)===String(event.id)&&item.status==="Allocated").map(item=>[String(item.resourceId),Number(item.quantity)]));syncScheduleSelectors();renderScheduleResourceRows();for(const input of scheduleForm.querySelectorAll("[data-schedule-resource]"))input.value=old.get(input.dataset.scheduleResource)||0;document.getElementById("schedulingView").scrollIntoView({behavior:"smooth",block:"start"});}
const openScheduleEditWithoutOptimization=openScheduleEdit;
openScheduleEdit=function(event){scheduleRequirementQuantities.clear();selectedOptimizationResources.clear();scheduleOptimizationData=null;scheduleOptimizationError="";scheduleOptimizationRequestId+=1;openScheduleEditWithoutOptimization(event);void refreshScheduleRecommendations();};
function resetScheduleEditor(){scheduleForm.reset();scheduleForm.elements.originalEventId.value="";scheduleForm.elements.eventId.disabled=false;document.getElementById("scheduleResourceRows").innerHTML="";document.getElementById("scheduleFormTitle").textContent="Schedule an Event";document.getElementById("confirmSchedule").textContent="Confirm Schedule";document.getElementById("scheduleError").textContent="";document.getElementById("scheduleFeedback").textContent="";syncScheduleSelectors();renderScheduleResourceRows();}
const resetScheduleEditorWithoutOptimization=resetScheduleEditor;
resetScheduleEditor=function(){scheduleRequirementQuantities.clear();selectedOptimizationResources.clear();scheduleOptimizationData=null;scheduleOptimizationError="";scheduleOptimizationLoading=false;scheduleOptimizationRequestId+=1;resetScheduleEditorWithoutOptimization();renderScheduleRecommendations();};
function scheduleFormError(message){document.getElementById("scheduleError").textContent=message;document.getElementById("scheduleFeedback").textContent="";}
async function confirmApiRecommendedSchedule(result){
  const eventId=Number(result.event.id),venueName=result.venue.name;
  const backendVenue=result.venue._apiVenueId?{id:result.venue._apiVenueId}:scheduleOptimizationData?.venueRecommendations?.find(item=>item.venue_name.toLowerCase()===String(venueName).toLowerCase());
  if(!backendVenue)return scheduleFormError("Register this venue in the backend and refresh recommendations before assigning backend resources.");
  const selectedResources=[...selectedOptimizationResources.entries()].map(([resourceId,quantity])=>({resource_id:Number(resourceId),quantity:Number(quantity)}));
  for(const selected of selectedResources){const recommendation=scheduleOptimizationData?.resourceRecommendations?.find(item=>item.id===selected.resource_id),currentQuantity=Number(scheduleRequirementQuantities.get(String(selected.resource_id))??recommendation?.estimated_required_quantity);if(!recommendation||!recommendation.recommended||selected.quantity!==currentQuantity)return scheduleFormError("A selected resource is no longer available. Refresh recommendations and select it again.");}
  document.getElementById("confirmSchedule").disabled=true;scheduleForm.setAttribute("aria-busy","true");
  try{
    const response=await financeApiRequest(`/optimization/${eventId}/confirm`,{method:"PUT",body:JSON.stringify({date:result.date,start_time:result.start,end_time:result.end,venue_id:backendVenue.id,expected_attendees:result.attendees,resources:selectedResources})});
    const confirmed=response.data,matchingVenue=venues.find(item=>item.name.toLowerCase()===confirmed.venue.venue_name.toLowerCase());
    const nextEvent={...result.event,date:result.date,startTime:result.start,endTime:result.end,venueId:matchingVenue?.id||`api:${confirmed.venue.id}`,venueName:confirmed.venue.venue_name,attendees:result.attendees};
    events=events.map(item=>String(item.id)===String(nextEvent.id)?nextEvent:item);
    const oldAllocations=allocations.filter(item=>String(item.eventId)===String(nextEvent.id)&&item.status==="Allocated");oldAllocations.forEach(item=>item.status="Cancelled");
    result.requested.forEach(({resource,quantity})=>allocations.push({id:nextAllocationId(),eventId:nextEvent.id,eventName:nextEvent.name,resourceId:resource.id,resourceName:resource.name,quantity,date:result.date,startTime:result.start,endTime:result.end,status:"Allocated"}));
    confirmed.assignments.forEach(item=>{const localResource=resources.find(resource=>resource.name.toLowerCase()===item.resourceName.toLowerCase());allocations.push({id:`API-A${item.assignmentId}`,eventId:nextEvent.id,eventName:nextEvent.name,resourceId:localResource?.id||`API-R${item.resourceId}`,resourceName:item.resourceName,quantity:item.quantity,date:result.date,startTime:result.start,endTime:result.end,status:"Allocated"});});
    const schedule=scheduleForEvent(nextEvent.id);if(schedule)schedule.status="Confirmed";else schedules.push({eventId:nextEvent.id,status:"Confirmed"});
    persistEvents();persistSchedules();persistAllocations();render();resetScheduleEditor();showToast("Availability was rechecked and the schedule was confirmed.");
  }catch(error){scheduleFormError(error.message||"Could not confirm this schedule.");if(error.status===409)refreshScheduleRecommendations();}
  finally{document.getElementById("confirmSchedule").disabled=false;scheduleForm.removeAttribute("aria-busy");}
}
scheduleForm.addEventListener("submit",event=>{const eventId=String(scheduleForm.elements.eventId.value);if(!backendEventIds.has(eventId)&&!scheduleForm.elements.venueId.value.startsWith("api:")&&!selectedOptimizationResources.size)return;event.preventDefault();event.stopImmediatePropagation();const result=validateSchedule();if(result.error){scheduleFormError(result.error);return;}void confirmApiRecommendedSchedule(result);},true);
document.getElementById("scheduleRecommendations").addEventListener("input",event=>{const input=event.target.closest("[data-recommendation-quantity]");if(!input)return;const id=String(input.dataset.recommendationQuantity),value=Number(input.value);if(Number.isInteger(value)&&value>0)scheduleRequirementQuantities.set(id,value);else scheduleRequirementQuantities.delete(id);if(selectedOptimizationResources.has(id)){if(Number.isInteger(value)&&value>0)selectedOptimizationResources.set(id,value);else selectedOptimizationResources.delete(id);}clearTimeout(scheduleRecommendationTimer);scheduleRecommendationTimer=setTimeout(()=>void refreshScheduleRecommendations(),300);});
document.getElementById("scheduleRecommendations").addEventListener("click",event=>{const venueButton=event.target.closest("[data-optimization-venue]");if(venueButton){const venue=scheduleOptimizationData?.venueRecommendations?.find(item=>item.id===Number(venueButton.dataset.optimizationVenue));if(!venue?.recommended)return;scheduleForm.elements.venueId.value=`api:${venue.id}`;updateScheduleVenueInfo();renderScheduleRecommendations();return;}const resourceButton=event.target.closest("[data-optimization-resource]");if(!resourceButton)return;const id=String(resourceButton.dataset.optimizationResource),item=scheduleOptimizationData?.resourceRecommendations?.find(resource=>String(resource.id)===id),quantity=Number(scheduleRequirementQuantities.get(id)??item?.estimated_required_quantity);if(selectedOptimizationResources.has(id)){selectedOptimizationResources.delete(id);renderScheduleRecommendations();return;}if(!item?.recommended||!Number.isInteger(quantity)||quantity<1){document.getElementById("scheduleRecommendationMessage").textContent="Enter a requirement quantity or use a supported estimate; only quantities available for this event time can be selected.";return;}selectedOptimizationResources.set(id,quantity);renderScheduleRecommendations();});
document.getElementById("refreshScheduleRecommendations").addEventListener("click",()=>void refreshScheduleRecommendations());
document.getElementById("checkScheduleAvailability").addEventListener("click",event=>{if(!scheduleForm.elements.venueId.value.startsWith("api:")&&!selectedOptimizationResources.size)return;event.stopImmediatePropagation();const result=validateSchedule();if(result.error){scheduleFormError(result.error);return;}void refreshScheduleRecommendations();document.getElementById("scheduleFeedback").textContent="Refreshing backend availability; final checks run again when you confirm.";},true);
scheduleForm.elements.eventId.addEventListener("change",()=>{scheduleRequirementQuantities.clear();selectedOptimizationResources.clear();scheduleOptimizationData=null;void refreshScheduleRecommendations();});
[
  scheduleForm.elements.date,scheduleForm.elements.startTime,scheduleForm.elements.endTime,scheduleForm.elements.attendees,
].forEach(field=>field.addEventListener("change",()=>{selectedOptimizationResources.clear();void refreshScheduleRecommendations();}));
document.getElementById("checkScheduleAvailability").addEventListener("click",()=>{const result=validateSchedule();if(result.error){scheduleFormError(result.error);return;}document.getElementById("scheduleError").textContent="";document.getElementById("scheduleFeedback").textContent="Availability confirmed. The venue and selected resources are available for this time.";});
scheduleForm.addEventListener("submit",event=>{event.preventDefault();const result=validateSchedule();if(result.error){scheduleFormError(result.error);return;}const {event:selectedEvent,venue,date,start,end,attendees,requested}=result;const oldAllocations=allocations.filter(item=>String(item.eventId)===String(selectedEvent.id)&&item.status==="Allocated");const nextEvent={...selectedEvent,date,startTime:start,endTime:end,venueId:venue.id,attendees};events=events.map(item=>String(item.id)===String(selectedEvent.id)?nextEvent:item);oldAllocations.forEach(item=>item.status="Cancelled");requested.forEach(({resource,quantity})=>allocations.push({id:nextAllocationId(),eventId:selectedEvent.id,eventName:selectedEvent.name,resourceId:resource.id,resourceName:resource.name,quantity,date,startTime:start,endTime:end,status:"Allocated"}));const schedule=scheduleForEvent(selectedEvent.id);if(schedule)schedule.status="Confirmed";else schedules.push({eventId:selectedEvent.id,status:"Confirmed"});persistEvents();persistSchedules();persistAllocations();render();resetScheduleEditor();showToast("Schedule confirmed successfully.");});
scheduleForm.elements.eventId.addEventListener("change",()=>{document.getElementById("scheduleError").textContent="";if(!scheduleForm.elements.originalEventId.value)document.getElementById("scheduleResourceRows").innerHTML="";updateScheduleEvent();renderScheduleCalendar();});
scheduleForm.elements.venueId.addEventListener("change",()=>{updateScheduleVenueInfo();renderScheduleResourceRows();});
["date","startTime","endTime"].forEach(name=>scheduleForm.elements[name].addEventListener("change",()=>{updateScheduleVenueInfo();renderScheduleResourceRows();renderScheduleCalendar();}));
document.getElementById("resetScheduleForm").addEventListener("click",resetScheduleEditor);
document.getElementById("scheduleStatusFilter").addEventListener("change",renderScheduling);
document.getElementById("scheduleDateFilter").addEventListener("change",renderScheduling);
document.getElementById("calendarDate").addEventListener("change",renderScheduleCalendar);
const reportFilterIds=["reportDateFrom","reportDateTo","reportEventType","reportEventStatus","reportVenueLocation","reportVenueAvailability","reportResourceType","reportResourceAvailability","reportScheduleDate","reportScheduleVenue"];
reportFilterIds.forEach(id=>{const field=document.getElementById(id);field.addEventListener(field.tagName==="SELECT"?"change":"input",renderReports);});
const performanceFilterIds=["performanceEventFilter","performanceDateFrom","performanceDateTo"];
performanceFilterIds.forEach(id=>document.getElementById(id).addEventListener("change",renderEventPerformanceReport));
document.getElementById("refreshPerformanceReport").addEventListener("click",loadEventPerformanceReport);
document.getElementById("clearPerformanceFilters").addEventListener("click",()=>{document.getElementById("performanceEventFilter").value="all";document.getElementById("performanceDateFrom").value="";document.getElementById("performanceDateTo").value="";renderEventPerformanceReport();});
const attendeeReportFilterIds=["attendeeReportEventFilter","attendeeReportDateFrom","attendeeReportDateTo","attendeeReportStatusFilter"];
attendeeReportFilterIds.forEach(id=>document.getElementById(id).addEventListener("change",renderAttendeeRegistrationReport));
document.getElementById("refreshAttendeeReport").addEventListener("click",loadAttendeeRegistrationReport);
document.getElementById("clearAttendeeReportFilters").addEventListener("click",()=>{document.getElementById("attendeeReportEventFilter").value="all";document.getElementById("attendeeReportDateFrom").value="";document.getElementById("attendeeReportDateTo").value="";document.getElementById("attendeeReportStatusFilter").value="all";renderAttendeeRegistrationReport();});
const budgetReportFilterIds=["budgetReportEventFilter","budgetReportDateFrom","budgetReportDateTo"];
budgetReportFilterIds.forEach(id=>document.getElementById(id).addEventListener("change",renderEventBudgetReport));
document.getElementById("refreshBudgetReport").addEventListener("click",loadEventBudgetReport);
document.getElementById("clearBudgetReportFilters").addEventListener("click",()=>{document.getElementById("budgetReportEventFilter").value="all";document.getElementById("budgetReportDateFrom").value="";document.getElementById("budgetReportDateTo").value="";renderEventBudgetReport();});
document.getElementById("vendorPerformanceNameFilter").addEventListener("input",renderVendorPerformanceReport);
["vendorPerformanceCategoryFilter","vendorPerformanceEventFilter","vendorPerformanceStatusFilter"].forEach(id=>document.getElementById(id).addEventListener("change",renderVendorPerformanceReport));
document.getElementById("refreshVendorPerformance").addEventListener("click",loadVendorPerformanceReport);
document.getElementById("clearVendorPerformanceFilters").addEventListener("click",()=>{document.getElementById("vendorPerformanceNameFilter").value="";["vendorPerformanceCategoryFilter","vendorPerformanceEventFilter","vendorPerformanceStatusFilter"].forEach(id=>document.getElementById(id).value="all");renderVendorPerformanceReport();});
document.getElementById("clearReportFilters").addEventListener("click",clearReportFilters);
const filteredReportExportConfig={
  performance:{title:"Event Performance Report",table:".performance-report-table",filters:[["Event","performanceEventFilter"],["Date from","performanceDateFrom"],["Date to","performanceDateTo"]]},
  attendees:{title:"Attendee Registration Report",table:".attendee-report-table",filters:[["Event","attendeeReportEventFilter"],["Registration date from","attendeeReportDateFrom"],["Registration date to","attendeeReportDateTo"],["Status","attendeeReportStatusFilter"]]},
  budgets:{title:"Event-wise Budget Report",table:".budget-report-table",filters:[["Event","budgetReportEventFilter"],["Event date from","budgetReportDateFrom"],["Event date to","budgetReportDateTo"]]},
  vendors:{title:"Vendor Performance Report",table:".vendor-performance-table",filters:[["Vendor name","vendorPerformanceNameFilter"],["Service category","vendorPerformanceCategoryFilter"],["Event","vendorPerformanceEventFilter"],["Contract status","vendorPerformanceStatusFilter"]]},
};
function setReportExportFeedback(report,message,isError=false){const feedback=document.querySelector(`[data-export-feedback="${report}"]`);if(!feedback)return;feedback.textContent=message;feedback.classList.toggle("is-error",isError);}
function readFilteredReport(report){
  const config=filteredReportExportConfig[report];
  if(!config)throw new Error("This report cannot be exported.");
  const table=document.querySelector(config.table);
  const headings=[...table.querySelectorAll("thead th")].map(cell=>String(cell.innerText||cell.textContent||"").replace(/\s+/g," ").trim());
  const bodyRows=[...table.querySelectorAll("tbody tr")];
  if(!headings.length||bodyRows.some(row=>row.querySelector(".dashboard-empty,.dashboard-error-cell")))return {...config,headings,rows:[],filters:readAppliedReportFilters(config)};
  const rows=bodyRows.map(row=>[...row.querySelectorAll("td")].map(cell=>String(cell.innerText||cell.textContent||"").replace(/\s+/g," ").trim())).filter(row=>row.length===headings.length);
  return {...config,headings,rows,filters:readAppliedReportFilters(config)};
}
function readAppliedReportFilters(config){
  return config.filters.map(([label,id])=>{
    const control=document.getElementById(id);
    if(!control)return null;
    let value=control.value;
    if(control.tagName==="SELECT")value=control.selectedOptions[0]?.textContent||value;
    if(!value||value==="all")return null;
    return [label,value];
  }).filter(Boolean);
}
function exportFilteredReport(report,format){
  try{
    const data=readFilteredReport(report);
    if(!data.rows.length){setReportExportFeedback(report,"There are no report records to export with the current filters.",true);return;}
    const generated=new Date();
    const dateStamp=generated.toISOString().slice(0,10);
    if(format==="csv"){
      downloadReportCsv(report,data.headings,data.rows,`eventsphere-${report}-report-${dateStamp}.csv`);
      setReportExportFeedback(report,`${data.rows.length.toLocaleString("en-IN")} filtered record${data.rows.length===1?"":"s"} downloaded as CSV.`);
      return;
    }
    if(format!=="pdf")throw new Error("Unsupported report export format.");
    const printWindow=window.open("","_blank");
    if(!printWindow)throw new Error("The PDF print window was blocked. Allow pop-ups for this page and try again.");
    printWindow.opener=null;
    const generatedLabel=generated.toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"});
    const filtersMarkup=data.filters.length?`<ul>${data.filters.map(([label,value])=>`<li><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</li>`).join("")}</ul>`:"<p>None</p>";
    const headMarkup=data.headings.map(value=>`<th>${escapeHtml(value)}</th>`).join("");
    const rowsMarkup=data.rows.map(row=>`<tr>${row.map(value=>`<td>${escapeHtml(value)}</td>`).join("")}</tr>`).join("");
    const printTitle=`EventSphere - ${data.title} - ${dateStamp}`;
    printWindow.document.open();
    printWindow.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(printTitle)}</title><style>
      @page{size:A4 landscape;margin:14mm 10mm 17mm;@bottom-right{content:"Page " counter(page);font:8pt Arial,sans-serif;color:#64748b}}
      *{box-sizing:border-box}body{font:9pt Arial,sans-serif;color:#14213d;margin:0}h1{font-size:18pt;color:#102743;margin:0 0 5px}.meta{font-size:8.5pt;color:#526784;margin:3px 0}.filters{margin:12px 0 14px;padding:8px 10px;background:#f1f6fd;border-left:3px solid #0861ef}.filters h2{font-size:10pt;margin:0 0 5px}.filters ul{margin:0;padding-left:17px}.filters li,.filters p{margin:2px 0;font-size:8pt}table{width:100%;border-collapse:collapse;table-layout:fixed;margin-top:10px}thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}th{background:#eaf2fc;color:#203b5e;font-size:7.4pt;text-align:left}th,td{border:1px solid #ccd8e7;padding:5px 4px;vertical-align:top;overflow-wrap:anywhere;word-break:break-word}td{font-size:7.2pt}tbody tr:nth-child(even){background:#f8fbff}.generated{margin-top:12px;color:#71819a;font-size:7.5pt}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
    </style></head><body><h1>${escapeHtml(data.title)}</h1><p class="meta">Generated: ${escapeHtml(generatedLabel)}</p><section class="filters"><h2>Applied filters</h2>${filtersMarkup}</section><table><thead><tr>${headMarkup}</tr></thead><tbody>${rowsMarkup}</tbody></table><p class="generated">EventSphere report · ${data.rows.length.toLocaleString("en-IN")} records</p><script>window.addEventListener('load',()=>setTimeout(()=>window.print(),300));</script></body></html>`);
    printWindow.document.close();
    setReportExportFeedback(report,"Print dialog opened. Choose Save as PDF to save the filtered report.");
  }catch(error){setReportExportFeedback(report,error.message||"The report could not be exported.",true);}
}
document.querySelectorAll("[data-export-format]").forEach(button=>button.addEventListener("click",()=>exportFilteredReport(button.dataset.exportReport,button.dataset.exportFormat)));
document.querySelectorAll("[data-export-report]:not([data-export-format])").forEach(button=>button.addEventListener("click",()=>{
  const name=button.dataset.exportReport,headers={events:["Event ID","Event Name","Event Type","Event Date","Start Time","End Time","Venue","Expected Attendees","Budget (INR)","Status"],venues:["Venue Name","Location","Capacity","Cost Per Day (INR)","Booking Status","Upcoming Bookings"],resources:["Resource Name","Resource Type","Total Quantity","Allocated Quantity","Available Quantity","Status"],schedules:["Event Name","Date","Start Time","End Time","Venue","Allocated Resources","Booking Status","Scheduling Conflicts"],budget:["Event","Event Budget (INR)","Venue Cost Estimate (INR)","Estimated Total (INR)","Basis"]}[name];downloadReportCsv(name,headers,currentReportData[name]||[]);showToast(`${name[0].toUpperCase()+name.slice(1)} report exported as CSV.`);
}));
schedulesTableBody.addEventListener("click",async event=>{const button=event.target.closest("button[data-schedule-action]");if(!button)return;const item=events.find(entry=>String(entry.id)===String(button.dataset.id)),schedule=scheduleForEvent(button.dataset.id);if(!item||!schedule)return;if(button.dataset.scheduleAction==="edit"){openScheduleEdit(item);return;}if(button.dataset.scheduleAction==="view"){viewDetails(item);document.querySelector("#detailsDialog .dialog-heading h2").textContent="Schedule Details";return;}if(button.dataset.scheduleAction==="cancel"&&confirm(`Cancel the schedule for "${item.name}"? Allocated quantities will be released.`)){if(backendEventIds.has(String(item.id))){try{await financeApiRequest(`/optimization/${encodeURIComponent(item.id)}/cancel`,{method:"POST",body:JSON.stringify({})});}catch(error){showToast(error.message||"The schedule could not be cancelled on the backend.");return;}}schedule.status="Cancelled";item.venueId="";item.venueName="";allocations=allocations.map(allocation=>String(allocation.eventId)===String(item.id)&&allocation.status==="Allocated"?{...allocation,status:"Cancelled"}:allocation);persistEvents();persistSchedules();persistAllocations();render();showToast("Schedule cancelled and resource quantities released.");}});
function setView(view) {
  const selectedView=view||"dashboard";
  const isDashboard=selectedView==="dashboard",isVenues=selectedView==="venues",isResources=selectedView==="resources",isScheduling=selectedView==="scheduling",isReports=selectedView==="reports",isForecasting=selectedView==="forecasting",isBudgets=selectedView==="budgets",isExpenses=selectedView==="expenses",isAttendees=selectedView==="attendees",isTickets=selectedView==="tickets",isTicketVerification=selectedView==="ticket-verification",isAttendance=selectedView==="attendance",isVendors=selectedView==="vendors",isEvents=selectedView==="events";currentView=selectedView;
  document.getElementById("organizerDashboardView").classList.toggle("hidden",!isDashboard);
  ["eventStats","events","eventForms"].forEach(id=>document.getElementById(id).classList.toggle("hidden",!isEvents));
  document.getElementById("venuesView").classList.toggle("hidden",!isVenues);
  document.getElementById("resourcesView").classList.toggle("hidden",!isResources);
  document.getElementById("schedulingView").classList.toggle("hidden",!isScheduling);
  document.getElementById("reportsView").classList.toggle("hidden",!isReports);
  document.getElementById("operationalForecastingView").classList.toggle("hidden",!isForecasting);
  document.getElementById("budgetsView").classList.toggle("hidden",!isBudgets);
  document.getElementById("expensesView").classList.toggle("hidden",!isExpenses);
  document.getElementById("attendeesView").classList.toggle("hidden",!isAttendees);
  document.getElementById("ticketsView").classList.toggle("hidden",!isTickets);
  document.getElementById("ticketVerificationView").classList.toggle("hidden",!isTicketVerification);
  document.getElementById("attendanceView").classList.toggle("hidden",!isAttendance);
  document.getElementById("vendorsView").classList.toggle("hidden",!isVendors);
  document.querySelector(".search-wrap").classList.toggle("hidden",isDashboard||isForecasting||isTickets||isTicketVerification||isAttendance||isVendors||isBudgets||isExpenses);
  document.getElementById("pageTitle").textContent=isDashboard?"Organizer Dashboard":isForecasting?"Operational Forecasting":isVendors?"Vendor Management":isAttendance?"Attendance Check-In":isTicketVerification?"Ticket Verification":isTickets?"Digital Tickets":isAttendees?"Attendee Registration":isVenues?"Venue Management":isResources?"Resource Management":isScheduling?"Event Scheduling":isReports?"Reports":isBudgets?"Budget Management":isExpenses?"Expense Management":"Event Management";
  document.getElementById("pageSubtitle").textContent=isDashboard?"Live event, finance, sponsorship and approval metrics from the EventSphere backend.":isForecasting?"Review evidence-based attendance, venue, equipment and operational budget estimates.":isVendors?"Register and review EventSphere service vendors.":isAttendance?"Record and review attendee check-ins.":isTicketVerification?"Check that a ticket is linked to a registered attendee.":isTickets?"Digital tickets issued for registered attendees.":isAttendees?"Register attendees for your existing events.":isVenues?"Manage venue details, availability and event bookings.":isResources?"Track inventory, allocations and availability across your events.":isScheduling?"Check availability and coordinate event venues and resources.":isReports?"Review live event performance alongside venue, resource, schedule and budget reports.":isBudgets?"Assign and update event budgets using the backend database.":isExpenses?"Record actual expenses and track event budget utilization.":"Create, view and manage your events efficiently.";
  searchInput.placeholder=isVendors?"Search vendors...":isAttendance?"Search events...":isAttendees?"Search events...":isVenues?"Search venues by name or location...":isResources?"Search resources and allocations...":isScheduling?"Search scheduled events, dates or venues...":isReports?"Search reports by event, venue or resource...":"Search events...";
  document.querySelectorAll(".nav-link[data-page]").forEach(link=>link.classList.toggle("active",link.dataset.page===view));
  if(isAttendees){refreshAttendeeRegistrations();loadAttendeeEvents();loadAttendeesFromApi();}
  if(isVenues||isResources||isScheduling)void loadBackendCatalogs();
  if(isEvents||isScheduling)void loadEventsFromBackend();
  if(isTickets)refreshDigitalTickets();
  if(isAttendance){refreshAttendeeRegistrations();refreshAttendanceRecords();}
  if(isTickets||isTicketVerification||isAttendance)loadAttendeesFromApi();
  if(isVendors){refreshVendors();refreshVendorAssignments();}
  if(isDashboard)loadOrganizerDashboard();
  if(isForecasting)loadOperationalForecastDashboard();
  if(isReports){loadEventPerformanceReport();loadAttendeeRegistrationReport();loadEventBudgetReport();loadVendorPerformanceReport();}
  if(isResources)loadResourceUtilizationDashboard();
  if(isBudgets){loadFinanceEvents();loadBudgetRecords();}
  if(isExpenses){loadFinanceEvents();loadExpenseRecords();loadExpenseApprovalData();if(document.getElementById("expenseSummaryEvent").value)loadExpenseBudgetSummary(document.getElementById("expenseSummaryEvent").value);}
  render();
}
document.querySelectorAll(".nav-link[data-page]").forEach(link => link.addEventListener("click",event => { event.preventDefault(); setView(link.dataset.page); }));
document.querySelectorAll("[data-dashboard-go]").forEach(button=>button.addEventListener("click",()=>setView(button.dataset.dashboardGo)));
document.getElementById("refreshDashboardButton").addEventListener("click",loadOrganizerDashboard);
document.getElementById("refreshOperationalForecast").addEventListener("click",loadOperationalForecastDashboard);
document.querySelectorAll(".nav-link[data-placeholder]").forEach(link=>link.addEventListener("click",event=>{event.preventDefault();showToast(`${link.dataset.placeholder} is not part of Milestone 1.`);}));
document.getElementById("notificationsButton").addEventListener("click",()=>showToast("You're all caught up."));
const attendeeForm=document.getElementById("attendeeForm");
const attendeeFormMessage=document.getElementById("attendeeFormMessage");
const attendeeActionMessage=document.getElementById("attendeeActionMessage");
const vendorForm=document.getElementById("vendorForm");
const vendorFormMessage=document.getElementById("vendorFormMessage");
const registerVendorButton=document.getElementById("registerVendorButton");
let vendorSubmissionInProgress=false;
const vendorAssignmentForm=document.getElementById("vendorAssignmentForm");
const vendorAssignmentMessage=document.getElementById("vendorAssignmentMessage");
const assignVendorButton=document.getElementById("assignVendorButton");
let vendorAssignmentSubmissionInProgress=false;
const ticketVerificationForm=document.getElementById("ticketVerificationForm");
const ticketVerificationInput=document.getElementById("ticketVerificationId");
const ticketVerificationMessage=document.getElementById("ticketVerificationMessage");
const ticketVerificationResult=document.getElementById("ticketVerificationResult");
const attendanceCheckInForm=document.getElementById("attendanceCheckInForm");
const attendanceTicketInput=document.getElementById("attendanceTicketId");
const attendanceCheckInMessage=document.getElementById("attendanceCheckInMessage");
attendeeForm.elements.registrationDate.value=dateToday();
function attendeeFieldError(field){
  const value=field.value.trim();
  if(field.name==="fullName")return value?"":"Enter the attendee's full name.";
  if(field.name==="email")return !value?"Enter an email address.":(!/^[A-Z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Z0-9!#$%&'*+/=?^_`{|}~-]+)*@[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?)+$/i.test(value)?"Enter a valid email address.":"");
  if(field.name==="phone"){
    if(!value)return "Enter a phone number.";
    const digits=value.replace(/\D/g,"");
    return /^\+?[\d\s().-]+$/.test(value)&&digits.length>=7&&digits.length<=15?"":"Enter a valid phone number (7 to 15 digits).";
  }
  if(field.name==="eventId")return attendeeApiEvents.some(item=>String(item.id)===field.value)?"":"Select an event from the backend event list.";
  if(field.name==="category")return ["General","VIP","Guest","Speaker","Sponsor","Volunteer"].includes(field.value)?"":"Select an attendee category.";
  if(field.name==="registrationDate")return validDateString(field.value)?"":"Provide a valid registration date.";
  return "";
}
function validateAttendeeField(field){
  const error=attendeeFieldError(field),message=attendeeForm.querySelector(`[data-error-for="${field.name}"]`);
  message.textContent=error;
  field.setAttribute("aria-invalid",error?"true":"false");
  return !error;
}
function vendorFieldError(field){
  const value=field.value.trim();
  if(field.name==="companyName")return value?"":"Enter the company name.";
  if(field.name==="contactPerson")return value?"":"Enter the contact person name.";
  if(field.name==="email")return !value?"Enter an email address.":(!/^[A-Z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Z0-9!#$%&'*+/=?^_`{|}~-]+)*@[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?)+$/i.test(value)?"Enter a valid email address.":"");
  if(field.name==="phone"){
    if(!value)return "Enter a phone number.";
    const digits=value.replace(/\D/g,"");
    return /^\+?[\d\s().-]+$/.test(value)&&digits.length>=7&&digits.length<=15?"":"Enter a valid phone number (7 to 15 digits).";
  }
  if(field.name==="serviceCategory")return VENDOR_SERVICE_CATEGORIES.includes(field.value)?"":"Select a service category.";
  if(field.name==="contractStatus")return VENDOR_CONTRACT_STATUSES.includes(field.value)?"":"Select a contract status.";
  if(field.name==="contractStartDate")return !value||validDateString(value)?"":"Enter a valid contract start date.";
  if(field.name==="contractEndDate"){
    if(value&&!validDateString(value))return "Enter a valid contract end date.";
    const startDate=vendorForm.elements.contractStartDate.value;
    return value&&startDate&&validDateString(startDate)&&value<startDate?"Contract end date cannot be earlier than the start date.":"";
  }
  return "";
}
function validateVendorField(field){
  const error=vendorFieldError(field),message=vendorForm.querySelector(`[data-error-for="${field.name}"]`);
  message.textContent=error;
  field.setAttribute("aria-invalid",error?"true":"false");
  return !error;
}
function nextVendorId(existingVendors){
  const usedIds=new Set(existingVendors.map(vendor=>String(vendor.id)));
  let sequence=Math.max(1000,...existingVendors.map(vendor=>Number(String(vendor.id).match(/^VEN(\d+)$/)?.[1])||0));
  let vendorId;
  do{vendorId=`VEN${++sequence}`;}while(usedIds.has(vendorId));
  return vendorId;
}
function nextVendorAssignmentId(existingAssignments){
  const usedIds=new Set(existingAssignments.map(assignment=>String(assignment.id)));
  let sequence=Math.max(1000,...existingAssignments.map(assignment=>Number(String(assignment.id).match(/^ASN(\d+)$/)?.[1])||0));
  let assignmentId;
  do{assignmentId=`ASN${++sequence}`;}while(usedIds.has(assignmentId));
  return assignmentId;
}
function createAttendeeId(existingRegistrations){
  let id;
  do{
    const token=globalThis.crypto?.randomUUID?globalThis.crypto.randomUUID():`${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    id=`ATT-${token}`;
  }while(existingRegistrations.some(registration=>String(registration.id)===id));
  return id;
}
function lookupSavedTicket(ticketId){
  let savedTickets,savedRegistrations;
  try{
    const ticketStorage=localStorage.getItem(TICKET_STORAGE_KEY);
    if(!hasValidDigitalTicketStore(ticketStorage))return {storageError:true};
    savedTickets=parseDigitalTickets(ticketStorage);
    savedRegistrations=attendeeRegistrations;
  }catch(error){
    console.error("Unable to read ticket verification data:",error);
    return {storageError:true};
  }
  const ticket=savedTickets.find(item=>String(item.ticketId).toUpperCase()===ticketId);
  if(!ticket)return {valid:false};
  const registration=savedRegistrations.find(item=>String(item.id)===String(ticket.registrationId));
  if(!isTicketableRegistration(registration)||!validDateString(registration.registrationDate))return {valid:false};
  const event=events.find(item=>String(item.id)===String(registration.eventId));
  const expectedEventName=String(registration.eventName||event?.name||"Event unavailable");
  const linked=String(ticket.eventId)===String(registration.eventId)&&
    String(ticket.fullName||"").trim()===String(registration.fullName).trim()&&
    String(ticket.email||"").trim().toLowerCase()===String(registration.email).trim().toLowerCase()&&
    String(ticket.category||"")===String(registration.category)&&
    String(ticket.eventName||"")===expectedEventName;
  if(!linked)return {valid:false};
  return isRegistrationCancelled(registration)?{valid:false,cancelled:true}:{valid:true,ticket,registration,eventName:expectedEventName};
}
function setAttendeeActionMessage(message,success=false){
  attendeeActionMessage.textContent=message;
  attendeeActionMessage.classList.toggle("form-success",success);
}
function resolveRegistrationIdentifier(registrations,tickets,identifier){
  const value=String(identifier||"").trim();
  const direct=registrations.find(registration=>String(registration.id)===value);
  if(direct)return direct;
  const ticketId=value.replace(/\s+/g,"").toUpperCase();
  const ticket=tickets.find(item=>String(item.ticketId).toUpperCase()===ticketId);
  return ticket?registrations.find(registration=>String(registration.id)===String(ticket.registrationId)):undefined;
}
function syncAttendanceForApiAttendee(registration,status=registration.status){
  try{
    const storage=localStorage.getItem(ATTENDANCE_STORAGE_KEY);
    if(!hasValidAttendanceStore(storage))return false;
    const records=parseAttendanceRecords(storage),updated=records.map(record=>String(record.registrationId)===String(registration.id)?{...record,fullName:registration.fullName,eventName:registration.eventName,registrationStatus:status}:record);
    if(updated.some((record,index)=>record!==records[index]))localStorage.setItem(ATTENDANCE_STORAGE_KEY,JSON.stringify(updated));
    attendanceRecords=updated;
    return true;
  }catch(error){console.error("Unable to synchronize local attendance details:",error);return false;}
}
function syncTicketForApiAttendee(registration){
  try{
    const storage=localStorage.getItem(TICKET_STORAGE_KEY);
    if(!hasValidDigitalTicketStore(storage))return false;
    const tickets=parseDigitalTickets(storage),updated=tickets.map(ticket=>String(ticket.registrationId)===String(registration.id)?{...ticket,fullName:registration.fullName,email:registration.email,phone:registration.phone,eventId:registration.eventId,eventName:registration.eventName,category:registration.category,registrationDate:registration.registrationDate}:ticket);
    if(updated.some((ticket,index)=>ticket!==tickets[index]))localStorage.setItem(TICKET_STORAGE_KEY,JSON.stringify(updated));
    digitalTickets=updated;
    return true;
  }catch(error){console.error("Unable to synchronize local ticket details:",error);return false;}
}
function setAttendeeEditMode(databaseId=null){
  attendeeEditDatabaseId=databaseId===null?null:Number(databaseId);
  const title=attendeeForm.closest(".form-panel").querySelector(".panel-header h2");
  const resetButton=attendeeForm.querySelector('button[type="reset"]');
  title.textContent=attendeeEditDatabaseId===null?"Attendee Registration":"Update Attendee Registration";
  resetButton.textContent=attendeeEditDatabaseId===null?"Reset":"Cancel edit";
  refreshAttendeeSubmitState();
}
function showAttendeeDetails(attendee){
  const dialog=document.getElementById("detailsDialog"),content=document.getElementById("detailsContent");
  document.querySelector("#detailsDialog .dialog-heading h2").textContent="Attendee Details";
  content.innerHTML=`<div class="details-body"><div class="detail-item"><span>Registration ID</span><strong>${escapeHtml(attendee.registration_id)}</strong></div><div class="detail-item"><span>Database ID</span><strong>${escapeHtml(attendee.id)}</strong></div><div class="detail-item"><span>Full name</span><strong>${escapeHtml(attendee.full_name)}</strong></div><div class="detail-item"><span>Email</span><strong>${escapeHtml(attendee.email)}</strong></div><div class="detail-item"><span>Phone</span><strong>${escapeHtml(attendee.phone)}</strong></div><div class="detail-item"><span>Event</span><strong>${escapeHtml(attendee.event_name)}</strong></div><div class="detail-item"><span>Category</span><strong>${escapeHtml(attendee.category)}</strong></div><div class="detail-item"><span>Registration date</span><strong>${escapeHtml(formatDate(attendee.registration_date))}</strong></div><div class="detail-item"><span>Status</span><strong><span class="status ${attendee.status==="Cancelled"?"status-cancelled":"status-active"}">${escapeHtml(attendee.status)}</span></strong></div></div>`;
  if(!dialog.open)dialog.showModal();
}
async function viewAttendeeDetails(databaseId){
  const dialog=document.getElementById("detailsDialog"),content=document.getElementById("detailsContent");
  document.querySelector("#detailsDialog .dialog-heading h2").textContent="Attendee Details";
  content.textContent="Loading attendee details from the backend…";
  if(!dialog.open)dialog.showModal();
  try{const response=await attendeeApiRequest(`/attendees/${encodeURIComponent(databaseId)}`);showAttendeeDetails(response.data);}
  catch(error){content.textContent=error.message;setAttendeeActionMessage(error.message);}
}
async function editAttendee(databaseId){
  setAttendeeActionMessage("Loading attendee details from the backend…");
  try{
    const response=await attendeeApiRequest(`/attendees/${encodeURIComponent(databaseId)}`),attendee=response.data;
    const mapped=mapApiAttendee(attendee);
    attendeeForm.elements.fullName.value=mapped.fullName;
    attendeeForm.elements.email.value=mapped.email;
    attendeeForm.elements.phone.value=mapped.phone;
    attendeeForm.elements.eventId.value=String(mapped.eventId);
    attendeeForm.elements.category.value=mapped.category;
    attendeeForm.elements.registrationDate.value=mapped.registrationDate;
    attendeeForm.elements.notes.value=mapped.notes;
    attendeeForm.querySelectorAll(".field-error").forEach(message=>message.textContent="");
    attendeeForm.querySelectorAll("[aria-invalid]").forEach(field=>field.removeAttribute("aria-invalid"));
    setAttendeeEditMode(mapped.databaseId);
    setAttendeeActionMessage("");
    attendeeFormMessage.textContent="Attendee details loaded. Update the fields and save your changes.";
    attendeeFormMessage.classList.remove("form-success");
    attendeeForm.scrollIntoView({behavior:"smooth",block:"center"});
    attendeeForm.elements.fullName.focus();
  }catch(error){setAttendeeActionMessage(error.message||"Attendee details could not be loaded.");}
}
async function cancelAttendeeRegistration(databaseId){
  setAttendeeActionMessage("");
  const registration=apiAttendeeRegistrations.find(item=>String(item.databaseId)===String(databaseId));
  if(!registration){setAttendeeActionMessage("This registration is no longer in the attendee list. Refresh the list and try again.");return;}
  if(isRegistrationCancelled(registration)){setAttendeeActionMessage("This registration has already been cancelled.");return;}
  if(!confirm(`Cancel the registration for ${String(registration.fullName||"this attendee")}? The attendee record and any existing ticket will be retained.`))return;
  setAttendeeActionMessage("Cancelling registration…");
  const rowButtons=[...document.querySelectorAll("#attendeeTable button[data-attendee-action]")].filter(button=>button.dataset.id===String(databaseId));
  rowButtons.forEach(button=>{button.disabled=true;});
  try{
    const response=await attendeeApiRequest(`/attendees/${encodeURIComponent(databaseId)}`,{method:"DELETE"});
    const updated=mapApiAttendee(response.data);
    apiAttendeeRegistrations=apiAttendeeRegistrations.map(item=>item.databaseId===updated.databaseId?updated:item);
    rebuildAttendeeRegistrations();
    syncAttendanceForApiAttendee(updated,"Cancelled");
    await loadAttendeesFromApi();
    renderAttendees();
    renderAttendanceRecords();
    setAttendeeActionMessage("Registration cancelled. The attendee history and ticket were retained.",true);
    showToast("Registration cancelled successfully.");
  }catch(error){
    setAttendeeActionMessage(error.message||"Registration cancellation failed.");
    if(error.status===404||error.status===409)await loadAttendeesFromApi();
  }finally{
    rowButtons.filter(button=>button.isConnected).forEach(button=>{button.disabled=false;});
  }
}
function clearTicketVerificationResult(){
  ticketVerificationMessage.textContent="";
  ticketVerificationMessage.classList.remove("error","success");
  ticketVerificationInput.removeAttribute("aria-invalid");
  ticketVerificationResult.classList.add("hidden");
}
ticketVerificationForm.addEventListener("submit",event=>{
  event.preventDefault();
  clearTicketVerificationResult();
  const ticketId=ticketVerificationInput.value.replace(/\s+/g,"").toUpperCase();
  ticketVerificationInput.value=ticketId;
  if(!ticketId){
    ticketVerificationMessage.textContent="Enter a ticket ID to verify.";
    ticketVerificationMessage.classList.add("error");
    ticketVerificationInput.setAttribute("aria-invalid","true");
    ticketVerificationInput.focus();
    return;
  }
  const result=lookupSavedTicket(ticketId);
  if(result.storageError){
    ticketVerificationMessage.textContent="Saved ticket data could not be accessed. Please check browser storage and try again.";
    ticketVerificationMessage.classList.add("error");
    return;
  }
  if(result.cancelled){
    ticketVerificationMessage.textContent="This registration has been cancelled. This ticket is no longer valid.";
    ticketVerificationMessage.classList.add("error");
    return;
  }
  if(!result.valid){
    ticketVerificationMessage.textContent="Ticket ID not found or not linked to a valid attendee registration.";
    ticketVerificationMessage.classList.add("error");
    return;
  }
  document.getElementById("verifiedTicketId").textContent=result.ticket.ticketId;
  document.getElementById("verifiedAttendeeName").textContent=result.registration.fullName;
  document.getElementById("verifiedEventName").textContent=result.eventName;
  document.getElementById("verifiedAttendeeCategory").textContent=result.registration.category;
  const dateRow=document.getElementById("verifiedRegistrationDateRow");
  const registrationDate=validDateString(result.registration.registrationDate)?formatDate(result.registration.registrationDate):"";
  document.getElementById("verifiedRegistrationDate").textContent=registrationDate;
  dateRow.classList.toggle("hidden",!registrationDate);
  document.getElementById("verifiedTicketStatus").textContent="Valid";
  ticketVerificationResult.classList.remove("hidden");
  ticketVerificationMessage.textContent="Ticket is valid.";
  ticketVerificationMessage.classList.add("success");
});
ticketVerificationInput.addEventListener("input",clearTicketVerificationResult);
document.getElementById("clearTicketVerification").addEventListener("click",()=>{
  ticketVerificationForm.reset();
  clearTicketVerificationResult();
  ticketVerificationInput.focus();
});
function clearAttendanceCheckInMessage(){
  attendanceCheckInMessage.textContent="";
  attendanceCheckInMessage.classList.remove("error","success");
  attendanceTicketInput.removeAttribute("aria-invalid");
}
attendanceCheckInForm.addEventListener("submit",event=>{
  event.preventDefault();
  clearAttendanceCheckInMessage();
  const ticketId=attendanceTicketInput.value.replace(/\s+/g,"").toUpperCase();
  attendanceTicketInput.value=ticketId;
  if(!ticketId){
    attendanceCheckInMessage.textContent="Enter a ticket ID to check in the attendee.";
    attendanceCheckInMessage.classList.add("error");
    attendanceTicketInput.setAttribute("aria-invalid","true");
    attendanceTicketInput.focus();
    return;
  }
  const ticketResult=lookupSavedTicket(ticketId);
  if(ticketResult.storageError){
    attendanceCheckInMessage.textContent="Saved ticket or attendee data could not be accessed. Please check browser storage and try again.";
    attendanceCheckInMessage.classList.add("error");
    return;
  }
  if(ticketResult.cancelled){
    attendanceCheckInMessage.textContent="This registration has been cancelled. Check-in is not allowed.";
    attendanceCheckInMessage.classList.add("error");
    return;
  }
  if(!ticketResult.valid){
    attendanceCheckInMessage.textContent="Ticket ID not found or not linked to a valid attendee registration.";
    attendanceCheckInMessage.classList.add("error");
    attendanceTicketInput.setAttribute("aria-invalid","true");
    return;
  }
  let previousAttendanceStorage,latestAttendanceRecords;
  try{
    previousAttendanceStorage=localStorage.getItem(ATTENDANCE_STORAGE_KEY);
    if(!hasValidAttendanceStore(previousAttendanceStorage)){
      attendanceCheckInMessage.textContent="Saved attendance data has an unsupported or malformed record. No check-in was recorded and the original data was preserved. Please ask an administrator to review the attendance records.";
      attendanceCheckInMessage.classList.add("error");
      return;
    }
    latestAttendanceRecords=parseAttendanceRecords(previousAttendanceStorage);
  }catch(error){
    console.error("Unable to read attendance records:",error);
    attendanceCheckInMessage.textContent="Attendance records could not be accessed. Please check browser storage and try again.";
    attendanceCheckInMessage.classList.add("error");
    return;
  }
  if(latestAttendanceRecords.some(record=>String(record.ticketId).replace(/\s+/g,"").toUpperCase()===ticketId)){
    attendanceRecords=latestAttendanceRecords;
    renderAttendanceRecords();
    attendanceCheckInMessage.textContent="This attendee has already checked in.";
    attendanceCheckInMessage.classList.add("error");
    return;
  }
  const attendanceRecord={
    ticketId:ticketResult.ticket.ticketId,
    registrationId:String(ticketResult.registration.id),
    fullName:String(ticketResult.registration.fullName||""),
    eventName:ticketResult.eventName,
    checkInDate:dateToday(),
    checkInTime:timeNow(),
    status:"Present"
  };
  const updatedAttendanceRecords=[...latestAttendanceRecords,attendanceRecord];
  try{
    localStorage.setItem(ATTENDANCE_STORAGE_KEY,JSON.stringify(updatedAttendanceRecords));
  }catch(error){
    console.error("Unable to save attendance record:",error);
    attendanceCheckInMessage.textContent="Check-in could not be saved. Please check browser storage and try again.";
    attendanceCheckInMessage.classList.add("error");
    return;
  }
  attendanceRecords=updatedAttendanceRecords;
  renderAttendanceRecords();
  attendanceCheckInMessage.textContent="Attendee checked in successfully.";
  attendanceCheckInMessage.classList.add("success");
});
attendanceTicketInput.addEventListener("input",clearAttendanceCheckInMessage);
document.getElementById("clearAttendanceCheckIn").addEventListener("click",()=>{
  attendanceCheckInForm.reset();
  clearAttendanceCheckInMessage();
  attendanceTicketInput.focus();
});
vendorForm.addEventListener("submit",event=>{
  event.preventDefault();
  vendorFormMessage.textContent="";
  vendorFormMessage.classList.remove("form-success");
  const requiredAndOptionalDateFields=[...vendorForm.querySelectorAll("[data-vendor-field]")];
  const firstInvalid=requiredAndOptionalDateFields.find(field=>!validateVendorField(field));
  if(firstInvalid){firstInvalid.focus();return;}
  if(vendorSubmissionInProgress)return;
  vendorSubmissionInProgress=true;
  registerVendorButton.disabled=true;
  try{
    const previousVendorStorage=localStorage.getItem(VENDOR_STORAGE_KEY);
    if(!hasValidVendorStore(previousVendorStorage)){
      vendorFormMessage.textContent="Saved vendor data could not be read. No vendor was saved; please repair or clear the saved data and try again.";
      return;
    }
    const latestVendors=parseVendors(previousVendorStorage);
    const vendor={
      id:nextVendorId(latestVendors),
      companyName:vendorForm.elements.companyName.value.trim(),
      contactPerson:vendorForm.elements.contactPerson.value.trim(),
      email:vendorForm.elements.email.value.trim(),
      phone:vendorForm.elements.phone.value.trim(),
      serviceCategory:vendorForm.elements.serviceCategory.value,
      contractStatus:vendorForm.elements.contractStatus.value,
      contractStartDate:vendorForm.elements.contractStartDate.value,
      contractEndDate:vendorForm.elements.contractEndDate.value,
      notes:vendorForm.elements.notes.value.trim(),
      registrationDate:dateToday()
    };
    const updatedVendors=[...latestVendors,vendor];
    localStorage.setItem(VENDOR_STORAGE_KEY,JSON.stringify(updatedVendors));
    vendors=updatedVendors;
    renderVendors();
    renderVendorAssignments();
    vendorForm.reset();
    vendorFormMessage.textContent="Vendor registered successfully.";
    vendorFormMessage.classList.add("form-success");
    showToast("Vendor registered successfully.");
  }catch(error){
    console.error("Unable to save vendor:",error);
    vendorFormMessage.textContent="Vendor could not be saved. Please check browser storage and try again.";
  }finally{
    vendorSubmissionInProgress=false;
    registerVendorButton.disabled=false;
  }
});
vendorForm.addEventListener("input",event=>{
  const fields=event.target.name==="contractStartDate"||event.target.name==="contractEndDate"
    ?[vendorForm.elements.contractStartDate,vendorForm.elements.contractEndDate]
    :[event.target];
  fields.filter(field=>field.matches("[data-vendor-field]")).forEach(validateVendorField);
  vendorFormMessage.textContent="";
  vendorFormMessage.classList.remove("form-success");
});
vendorForm.addEventListener("change",event=>{
  const fields=event.target.name==="contractStartDate"||event.target.name==="contractEndDate"
    ?[vendorForm.elements.contractStartDate,vendorForm.elements.contractEndDate]
    :[event.target];
  fields.filter(field=>field.matches("[data-vendor-field]")).forEach(validateVendorField);
});
vendorForm.addEventListener("reset",()=>{
  vendorFormMessage.textContent="";
  vendorFormMessage.classList.remove("form-success");
  vendorForm.querySelectorAll(".vendor-field-error").forEach(message=>message.textContent="");
  vendorForm.querySelectorAll("[aria-invalid]").forEach(field=>field.removeAttribute("aria-invalid"));
});
document.getElementById("cancelVendorForm").addEventListener("click",()=>{
  vendorForm.reset();
  vendorForm.elements.companyName.focus();
});
function clearVendorAssignmentMessage(){
  vendorAssignmentMessage.textContent="";
  vendorAssignmentMessage.classList.remove("form-success");
}
function validateVendorAssignmentForm(){
  const vendorField=vendorAssignmentForm.elements.vendorId,eventField=vendorAssignmentForm.elements.eventId;
  const vendorError=vendors.some(vendor=>String(vendor.id)===vendorField.value)?"":"Select a registered vendor.";
  const eventError=events.some(item=>String(item.id)===eventField.value)?"":"Select an existing event.";
  vendorAssignmentForm.querySelector('[data-error-for="vendorId"]').textContent=vendorError;
  vendorAssignmentForm.querySelector('[data-error-for="eventId"]').textContent=eventError;
  vendorField.setAttribute("aria-invalid",vendorError?"true":"false");
  eventField.setAttribute("aria-invalid",eventError?"true":"false");
  if(vendorError){vendorField.focus();return false;}
  if(eventError){eventField.focus();return false;}
  return true;
}
vendorAssignmentForm.addEventListener("submit",event=>{
  event.preventDefault();
  clearVendorAssignmentMessage();
  if(!validateVendorAssignmentForm()||vendorAssignmentSubmissionInProgress)return;
  vendorAssignmentSubmissionInProgress=true;
  assignVendorButton.disabled=true;
  try{
    const previousStorage=localStorage.getItem(VENDOR_ASSIGNMENT_STORAGE_KEY);
    if(!hasValidVendorAssignmentStore(previousStorage)){
      vendorAssignmentMessage.textContent="Saved vendor assignments could not be read. No assignment was saved. Please repair or clear the saved data and try again.";
      return;
    }
    const latestAssignments=parseVendorAssignments(previousStorage);
    const vendorId=String(vendorAssignmentForm.elements.vendorId.value);
    const eventId=String(vendorAssignmentForm.elements.eventId.value);
    if(latestAssignments.some(assignment=>String(assignment.vendorId)===vendorId&&String(assignment.eventId)===eventId)){
      vendorAssignmentMessage.textContent="This vendor is already assigned to the selected event.";
      return;
    }
    const assignment={
      id:nextVendorAssignmentId(latestAssignments),
      vendorId,
      eventId,
      notes:vendorAssignmentForm.elements.notes.value.trim(),
      assignmentDate:dateToday()
    };
    const updatedAssignments=[...latestAssignments,assignment];
    localStorage.setItem(VENDOR_ASSIGNMENT_STORAGE_KEY,JSON.stringify(updatedAssignments));
    vendorAssignments=updatedAssignments;
    renderVendorAssignments();
    vendorAssignmentForm.reset();
    vendorAssignmentMessage.textContent="Vendor assigned to the event successfully.";
    vendorAssignmentMessage.classList.add("form-success");
    showToast("Vendor assigned to the event successfully.");
  }catch(error){
    console.error("Unable to save vendor assignment:",error);
    vendorAssignmentMessage.textContent="The assignment could not be saved. Please check browser storage and try again.";
  }finally{
    vendorAssignmentSubmissionInProgress=false;
    assignVendorButton.disabled=false;
  }
});
vendorAssignmentForm.addEventListener("change",event=>{
  if(event.target.name==="vendorId"||event.target.name==="eventId"){
    const error=vendors.some(vendor=>String(vendor.id)===vendorAssignmentForm.elements.vendorId.value)&&events.some(item=>String(item.id)===vendorAssignmentForm.elements.eventId.value);
    if(event.target.name==="vendorId")vendorAssignmentForm.querySelector('[data-error-for="vendorId"]').textContent=vendors.some(vendor=>String(vendor.id)===event.target.value)?"":"Select a registered vendor.";
    if(event.target.name==="eventId")vendorAssignmentForm.querySelector('[data-error-for="eventId"]').textContent=events.some(item=>String(item.id)===event.target.value)?"":"Select an existing event.";
    event.target.setAttribute("aria-invalid",event.target.value?"false":"true");
    if(error)clearVendorAssignmentMessage();
  }
});
vendorAssignmentForm.addEventListener("reset",()=>{
  clearVendorAssignmentMessage();
  vendorAssignmentForm.querySelectorAll(".vendor-field-error").forEach(message=>message.textContent="");
  vendorAssignmentForm.querySelectorAll("[aria-invalid]").forEach(field=>field.removeAttribute("aria-invalid"));
});
document.getElementById("cancelVendorAssignment").addEventListener("click",()=>vendorAssignmentForm.reset());
document.getElementById("vendorsTable").addEventListener("click",event=>{
  const button=event.target.closest("button[data-vendor-action='assign']");
  if(!button)return;
  const vendor=vendors.find(item=>String(item.id)===String(button.dataset.id));
  if(!vendor)return;
  vendorAssignmentForm.elements.vendorId.value=String(vendor.id);
  document.getElementById("vendorAssignmentForm").scrollIntoView({behavior:"smooth",block:"center"});
  vendorAssignmentForm.elements.eventId.focus();
});
document.getElementById("vendorAssignmentsTable").addEventListener("click",event=>{
  const button=event.target.closest("button[data-vendor-assignment-action='view']");
  if(!button)return;
  const assignment=vendorAssignments.find(item=>String(item.id)===String(button.dataset.id));
  if(!assignment)return;
  const vendor=vendors.find(item=>String(item.id)===String(assignment.vendorId));
  const assignedEvent=events.find(item=>String(item.id)===String(assignment.eventId));
  document.querySelector("#detailsDialog .dialog-heading h2").textContent="Vendor Assignment Details";
  document.getElementById("detailsContent").innerHTML=`<div class="details-body"><div class="detail-item"><span>Assignment ID</span><strong>${escapeHtml(assignment.id)}</strong></div><div class="detail-item"><span>Assignment Date</span><strong>${escapeHtml(validDateString(assignment.assignmentDate)?formatDate(assignment.assignmentDate):"Not provided")}</strong></div><div class="detail-item"><span>Vendor</span><strong>${escapeHtml(vendor?.companyName||"Vendor no longer available")}</strong></div><div class="detail-item"><span>Service Category</span><strong>${escapeHtml(vendor?.serviceCategory||"Not available")}</strong></div><div class="detail-item"><span>Contract Status</span><strong>${escapeHtml(vendor?.contractStatus||"Vendor unavailable")}</strong></div><div class="detail-item"><span>Event</span><strong>${escapeHtml(assignedEvent?.name||"Event no longer available")}</strong></div><div class="detail-item"><span>Event Date</span><strong>${escapeHtml(assignedEvent&&validDateString(assignedEvent.date)?formatDate(assignedEvent.date):"Not available")}</strong></div><p class="detail-description">${escapeHtml(assignment.notes||"No assignment notes provided.")}</p></div>`;
  document.getElementById("detailsDialog").showModal();
});
function saveTicketForApiRegistration(registration){
  const storage=localStorage.getItem(TICKET_STORAGE_KEY);
  if(!hasValidDigitalTicketStore(storage))throw new Error("Saved digital ticket data is invalid; the registration was saved but its ticket was not changed.");
  const tickets=parseDigitalTickets(storage);
  if(tickets.some(ticket=>String(ticket.registrationId)===String(registration.id))){digitalTickets=tickets;return;}
  const updated=[...tickets,createTicketForRegistration(registration,nextTicketId(tickets))];
  localStorage.setItem(TICKET_STORAGE_KEY,JSON.stringify(updated));
  digitalTickets=updated;
}
function showAttendeeApiValidationErrors(error){
  const names={full_name:"fullName",email:"email",phone:"phone",event_id:"eventId",category:"category",registration_date:"registrationDate"};
  (error.details||[]).forEach(detail=>{
    const name=names[detail.path],field=name&&attendeeForm.elements[name],message=name&&attendeeForm.querySelector(`[data-error-for="${name}"]`);
    if(field&&message){field.setAttribute("aria-invalid","true");message.textContent=detail.message;}
  });
}
attendeeForm.addEventListener("submit",async event=>{
  event.preventDefault();
  if(attendeeSubmissionInProgress)return;
  attendeeFormMessage.textContent="";
  attendeeFormMessage.classList.remove("form-success");
  const fields=[...attendeeForm.querySelectorAll("[required]")];
  const firstInvalid=fields.find(field=>!validateAttendeeField(field));
  if(firstInvalid){firstInvalid.focus();return;}
  if(attendeeEventsError||attendeeEventsLoading||!attendeeApiEvents.length){
    attendeeFormMessage.textContent=attendeeEventsError||"No backend events are available. Create an event through the backend before registering attendees.";
    return;
  }
  attendeeSubmissionInProgress=true;
  attendeeForm.setAttribute("aria-busy","true");
  refreshAttendeeSubmitState();
  const requestBody={
    full_name:attendeeForm.elements.fullName.value.trim(),
    email:attendeeForm.elements.email.value.trim(),
    phone:attendeeForm.elements.phone.value.trim(),
    event_id:Number(attendeeForm.elements.eventId.value),
    category:attendeeForm.elements.category.value,
    registration_date:attendeeForm.elements.registrationDate.value,
    notes:attendeeForm.elements.notes.value.trim()
  };
  try{
    const editingId=attendeeEditDatabaseId;
    const response=await attendeeApiRequest(editingId===null?"/attendees":`/attendees/${encodeURIComponent(editingId)}`,{
      method:editingId===null?"POST":"PUT",
      body:JSON.stringify(requestBody)
    });
    const registration=mapApiAttendee(response.data);
    const existingIndex=apiAttendeeRegistrations.findIndex(item=>item.databaseId===registration.databaseId);
    if(existingIndex<0)apiAttendeeRegistrations=[...apiAttendeeRegistrations,registration];
    else apiAttendeeRegistrations=apiAttendeeRegistrations.map(item=>item.databaseId===registration.databaseId?registration:item);
    rebuildAttendeeRegistrations();

    let ticketWarning="";
    if(editingId===null){
      try{saveTicketForApiRegistration(registration);}
      catch(error){ticketWarning=` The registration was saved, but its digital ticket could not be saved: ${error.message}`;}
    }else{
      syncTicketForApiAttendee(registration);
      syncAttendanceForApiAttendee(registration);
    }

    attendeeForm.reset();
    await loadAttendeesFromApi();
    renderDigitalTickets();
    renderAttendanceRecords();
    attendeeFormMessage.textContent=(editingId===null?"Attendee registration saved successfully.":"Attendee details updated successfully.")+ticketWarning;
    attendeeFormMessage.classList.toggle("form-success",!ticketWarning);
    setAttendeeActionMessage("");
    if(!ticketWarning)showToast(editingId===null?"Attendee registered successfully.":"Attendee updated successfully.");
  }catch(error){
    attendeeFormMessage.textContent=error.message||"The backend could not save this registration.";
    attendeeFormMessage.classList.remove("form-success");
    showAttendeeApiValidationErrors(error);
    if(error.status===404||error.status===409)await loadAttendeesFromApi();
  }finally{
    attendeeSubmissionInProgress=false;
    attendeeForm.removeAttribute("aria-busy");
    refreshAttendeeSubmitState();
  }
});
attendeeForm.addEventListener("input",event=>{
  if(event.target.matches("[required]"))validateAttendeeField(event.target);
  attendeeFormMessage.textContent="";
  attendeeFormMessage.classList.remove("form-success");
});
attendeeForm.addEventListener("change",event=>{if(event.target.matches("[required]"))validateAttendeeField(event.target);});
attendeeForm.addEventListener("reset",()=>{
  attendeeFormMessage.textContent="";
  attendeeFormMessage.classList.remove("form-success");
  attendeeForm.querySelectorAll(".field-error").forEach(message=>message.textContent="");
  attendeeForm.querySelectorAll("[aria-invalid]").forEach(field=>field.removeAttribute("aria-invalid"));
  const wasEditing=attendeeEditDatabaseId!==null;
  setTimeout(()=>{
    attendeeForm.elements.registrationDate.value=dateToday();
    if(wasEditing)setAttendeeEditMode(null);
  },0);
});
document.getElementById("attendeeSearchInput").addEventListener("input",renderAttendees);
document.getElementById("attendeeEventFilter").addEventListener("change",renderAttendees);
document.getElementById("attendeeTable").addEventListener("click",event=>{
  const button=event.target.closest("button[data-attendee-action]");
  if(!button)return;
  if(button.dataset.attendeeAction==="view")viewAttendeeDetails(button.dataset.id);
  else if(button.dataset.attendeeAction==="edit")editAttendee(button.dataset.id);
  else if(button.dataset.attendeeAction==="cancel")cancelAttendeeRegistration(button.dataset.id);
});
searchInput.addEventListener("input", () => { currentPage = 1; currentVenuePage = 1; currentResourcePage=1; render(); });
document.getElementById("availabilityFilter").addEventListener("change",() => { currentVenuePage = 1; renderVenues(); });
document.getElementById("prevVenuePage").addEventListener("click",() => { currentVenuePage=Math.max(1,currentVenuePage-1); renderVenues(); });
document.getElementById("nextVenuePage").addEventListener("click",() => { currentVenuePage++; renderVenues(); });
document.getElementById("addVenueBtn").addEventListener("click",() => { document.getElementById("addVenuePanel").scrollIntoView({behavior:"smooth",block:"center"}); addVenueForm.elements.name.focus(); });
document.querySelectorAll("[data-close-venue]").forEach(button => button.addEventListener("click",() => {
  if (button.dataset.closeVenue === "editVenuePanel") closeVenueEdit(); else clearVenueForm(addVenueForm);
}));
document.querySelectorAll(".venue-select, #addForm [name=date], #addForm [name=startTime], #addForm [name=endTime], #editForm [name=date], #editForm [name=startTime], #editForm [name=endTime]").forEach(field => field.addEventListener("change",() => {
  populateVenueSelectors(); updateVenueInfo(field.form);
}));
document.getElementById("prevPage").addEventListener("click", () => { currentPage = Math.max(1,currentPage-1); render(); });
document.getElementById("nextPage").addEventListener("click", () => { currentPage++; render(); });
document.getElementById("closeDetails").addEventListener("click", () => document.getElementById("detailsDialog").close());
document.getElementById("detailsDialog").addEventListener("click", event => { if (event.target === event.currentTarget) event.currentTarget.close(); });
refreshDigitalTickets();
resetAddForm(); closeEdit(); setView("dashboard");
loadAttendeeEvents();
loadAttendeesFromApi();

