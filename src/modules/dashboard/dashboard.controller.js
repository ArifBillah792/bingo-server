import { dashboardService } from "./dashboard.service.js";

// The id always comes from the verified user, never from the browser
export const dashboardController = {
  async customer(req, res) {
    res.json({ data: await dashboardService.getCustomer(req.user._id) });
  },

  async operator(req, res) {
    res.json({ data: await dashboardService.getOperator(req.user._id) });
  },

  async admin(req, res) {
    res.json({ data: await dashboardService.getAdmin() });
  },

  // Only admins reach this one, so they may choose the operator in the URL
  async operatorStatistics(req, res) {
    res.json({ data: await dashboardService.getOperatorStatistics(req.valid.params.id) });
  },
};
