// Records the Windows app's own mechanism and control board going through a
// set of scenarios, as tests/recorded.js, for tests/index.html to replay on
// the JavaScript port. bin\record.ps1 builds and runs it.

#include <cstdio>
#include <cstring>
#include <string>
#include <vector>

#include "simulation.h"

namespace {

// Something done at a tick, a hundredth of a second.
struct Act {
    int tick;
    std::string what;
    double value = 0;
};

struct Scenario {
    std::string name;
    std::string equipment;
    double seconds;
    std::vector<Act> acts;
};

void apply(Simulation &sim, const Act &a) {
    Mechanism &m = sim.mechanism();
    Control &c = sim.control();
    Mechanism::Settings ms = m.settings();
    Control::Settings cs = c.settings();
    const bool on = a.value != 0;
    if (a.what == "open") c.setRequest(Control::Request::Open);
    else if (a.what == "close") c.setRequest(Control::Request::Close);
    else if (a.what == "nudge") c.setRequest(Control::Request::Nudge);
    else if (a.what == "hand") m.setObstruction(Mechanism::Obstruction::Hand);
    else if (a.what == "gauge") m.setObstruction(Mechanism::Obstruction::Gauge);
    else if (a.what == "clear") m.setObstruction(Mechanism::Obstruction::None);
    else if (a.what == "pry") m.setPry(on);
    else if (a.what == "key") m.setKey(on);
    else if (a.what == "push") m.setPush(on);
    else if (a.what == "car") m.setCarTarget(a.value);
    else if (a.what == "power") sim.setPower(on);
    else if (a.what == "carWeight") ms.carWeight = a.value;
    else if (a.what == "hatchWeight") ms.hatchWeight = a.value;
    else if (a.what == "closer") ms.closer = a.value;
    else if (a.what == "friction") ms.friction = a.value;
    else if (a.what == "debris") ms.debris = on;
    else if (a.what == "stickyLock") ms.stickyLock = on;
    else if (a.what == "highOpen") cs.highOpen = a.value;
    else if (a.what == "highClose") cs.highClose = a.value;
    else if (a.what == "closeTorque") cs.closeTorque = a.value;
    else if (a.what == "lightCurtain") cs.lightCurtain = on;
    else { std::fprintf(stderr, "unknown act %s\n", a.what.c_str()); std::exit(1); }
    m.configure(ms);
    c.configure(cs);
}

const char *stateName(Control::State s) {
    switch (s) {
    case Control::State::Closed: return "closed";
    case Control::State::Opening: return "opening";
    case Control::State::Open: return "open";
    case Control::State::Closing: return "closing";
    case Control::State::Stalled: return "stalled";
    case Control::State::Off: return "off";
    }
    return "";
}

} // namespace

int main() {
    std::vector<Scenario> all;
    for (const std::string eq : {"otis"}) {
        all.push_back({"a cycle", eq, 9, {{10, "open"}, {350, "close"}}});
        all.push_back({"a hand in the doorway, reversed by the light curtain", eq, 12,
                       {{10, "open"}, {300, "close"}, {450, "hand"}, {800, "clear"}}});
        all.push_back({"the force gauge, light curtain off", eq, 9,
                       {{0, "gauge"}, {0, "lightCurtain", 0}, {10, "open"}, {330, "close"}, {800, "clear"}}});
        all.push_back({"opening out of the unlocking zone", eq, 9, {{0, "car", 0.0889}, {250, "open"}, {600, "close"}}});
        all.push_back({"grit in the sill", eq, 9, {{0, "debris", 1}, {10, "open"}, {330, "close"}}});
        all.push_back({"a gummed-up pivot", eq, 9, {{0, "stickyLock", 1}, {10, "open"}, {330, "close"}}});
        all.push_back({"prying, then unlocking and prying", eq, 7,
                       {{10, "pry", 1}, {100, "pry", 0}, {150, "car", 0.2}, {600, "key", 1}, {620, "pry", 1}, {660, "key", 0}, {680, "pry", 0}}});
        all.push_back({"power off, pushed open from inside", eq, 8, {{0, "power", 0}, {20, "push", 1}, {400, "push", 0}, {450, "power", 1}}});
        all.push_back({"nudged shut, prying at it standing open", eq, 12,
                       {{10, "open"}, {280, "pry", 1}, {340, "pry", 0}, {360, "nudge"}}});
        all.push_back({"every adjustment off its mark", eq, 9,
                       {{0, "carWeight", 1.6}, {0, "hatchWeight", 0.7}, {0, "closer", 2}, {0, "friction", 2.5}, {0, "highOpen", 60},
                        {0, "highClose", 40}, {0, "closeTorque", 2.5}, {10, "open"}, {330, "close"}}});
    }

    std::printf("'use strict';\n\n// Recorded from the Windows app by tests/record.cpp. Don't edit: run\n// bin\\record.ps1 to record it again.\n");
    std::printf("const Recorded = {\n");
    std::printf("columns: ['psi', 'car0', 'car1', 'hatch0', 'hatch1', 'r', 'grip', 'u', 'z', 'frequency', 'motorTorque', 'linkForce', "
                "'frontForce', 'rearForce', 'energy', 'needle'],\nscenarios: [\n");
    for (const Scenario &s : all) {
        Simulation sim;
        sim.mechanism().setEquipment(s.equipment == "otis" ? Mechanism::Equipment::Otis : Mechanism::Equipment::Gal);
        sim.reset();
        std::printf("{ name: \"%s\", equipment: '%s', acts: [", s.name.c_str(), s.equipment.c_str());
        for (const Act &a : s.acts)
            std::printf("[%d, '%s', %.17g], ", a.tick, a.what.c_str(), a.value);
        std::printf("],\nsamples: [\n");
        size_t next = 0;
        const int ticks = int(s.seconds * 100 + 0.5);
        for (int tick = 0; tick < ticks; ++tick) {
            for (; next < s.acts.size() && s.acts[next].tick == tick; ++next)
                apply(sim, s.acts[next]);
            sim.advance(0.01);
            if (tick % 10 != 9)
                continue;
            const Mechanism &m = sim.mechanism();
            const Control &c = sim.control();
            std::printf("['%s', '%s', %d%d%d%d", stateName(c.state()), Control::zoneName(c.zone()), 1, m.doorLock(), m.gateSwitch(), m.restricted());
            for (double v : {m.crankTravel(), m.carPosition(0), m.carPosition(1), m.hatchPosition(0), m.hatchPosition(1), m.rearBack(),
                             m.gripTurn(), m.lockTravel(), m.carOffset(), c.frequency(), m.motorTorque(), m.linkForce(), m.frontVaneForce(),
                             m.rearVaneForce(), m.kineticEnergy(), sim.needle()})
                std::printf(", %.8g", v);
            std::printf("],\n");
        }
        const Simulation::Measures &x = sim.measures();
        std::printf("],\nmeasures: { openTime: %.10g, closeTime: %.10g, averageEnergy: %.10g, peakEnergy: %.10g, gaugeForce: %.10g, stallForce: "
                    "%.10g }, reversals: %d },\n",
                    x.openTime, x.closeTime, x.averageEnergy, x.peakEnergy, x.gaugeForce, x.stallForce, sim.control().reversals());
    }
    std::printf("] };\n");
}
