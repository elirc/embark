import {
  statechartConcepts,
  formWorkflowConcepts,
  clientCacheConcepts,
} from "./wave4-platform/state-forms-cache";
import {
  paginationConcepts,
  routingConcepts,
  offlineConcepts,
} from "./wave4-platform/pagination-routing-offline";
import {
  schedulingConcepts,
  resourceConcepts,
  componentConcepts,
} from "./wave4-platform/scheduling-resources-components";
import {
  observabilityConcepts,
  performanceConcepts,
  securityConcepts,
} from "./wave4-platform/observability-performance-security";

export const platformExpansionTracks = [
  { id: "platform-statecharts", title: "Statechart transitions" },
  { id: "platform-form-workflows", title: "Form data workflows" },
  { id: "platform-client-cache", title: "Client cache policies" },
  { id: "platform-pagination", title: "Pagination models" },
  { id: "platform-routing", title: "Routing and navigation state" },
  { id: "platform-offline", title: "Optimistic and offline models" },
  { id: "platform-scheduling", title: "Concurrency scheduling" },
  { id: "platform-resources", title: "Resource lifecycle" },
  { id: "platform-components", title: "Component interaction contracts" },
  { id: "platform-observability", title: "Observability models" },
  { id: "platform-performance", title: "Client performance models" },
  { id: "platform-secure-data", title: "Secure data handling" },
];

export const platformExpansionConcepts = [
  ...statechartConcepts,
  ...formWorkflowConcepts,
  ...clientCacheConcepts,
  ...paginationConcepts,
  ...routingConcepts,
  ...offlineConcepts,
  ...schedulingConcepts,
  ...resourceConcepts,
  ...componentConcepts,
  ...observabilityConcepts,
  ...performanceConcepts,
  ...securityConcepts,
];
