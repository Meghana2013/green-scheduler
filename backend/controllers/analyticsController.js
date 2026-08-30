export const getAnalytics = async (req, res) => {
  try {
    // STATIC ANALYTICS (replace with real ML later)
    const data = {
      weeklyCarbon: [152, 138, 118, 120, 112, 134, 90],
      weeklyRenewable: [123, 132, 118, 140, 145, 132, 160],
      intensity24hr: {
        actual: [98, 92, 85, 75, 72, 68, 50, 45, 42, 40, 60, 85],
        forecast: [95, 90, 84, 73, 70, 66, 48, 43, 41, 38, 58, 83]
      },
      monthlyCarbon: {
        traditional: [1200, 1150, 1250, 1100],
        optimized: [850, 820, 880, 780],
        saved: [350, 330, 370, 320]
      },
      topClusters: [
        { name: "Kerala Hydro Center", renewable: 95, carbon: 38 },
        { name: "Rajasthan Solar Farm", renewable: 85, carbon: 45 },
        { name: "Tamil Nadu Wind Park", renewable: 78, carbon: 52 }
      ]
    };

    res.json(data);

  } catch (error) {
    res.status(500).json({ message: "Error fetching analytics" });
  }
};
