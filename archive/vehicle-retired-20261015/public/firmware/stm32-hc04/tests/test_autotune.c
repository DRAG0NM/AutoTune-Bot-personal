#include <assert.h>
#include <stdio.h>
#include <string.h>
#include "../User/AutoTune.h"

static unsigned offCount;
static unsigned irqMask;
uint32_t AT_Lock(void) { unsigned p = irqMask; irqMask = 1; return p; }
void AT_Unlock(uint32_t previous) { irqMask = previous; }
void AT_MotorsOff(void) { ++offCount; }

int main(void)
{
    volatile AT_State s;
    AT_Frame frame = {{0}, 0, 0, 0};
    char reply[80], body[AT_FRAME_SIZE];
    unsigned i;

    AT_Init(&s);
    assert(!s.running && !s.owner && s.angle.Kp == 5.0f);
    assert(AT_Byte(&frame, '[', 0) == 0);
    for (i = 0; "cmd,Stop,1"[i]; ++i) assert(AT_Byte(&frame, "cmd,Stop,1"[i], 0) == 0);
    assert(AT_Byte(&frame, ']', 0) == 1);
    assert(!strcmp(frame.data, "cmd,Stop,1"));

    strcpy(body, "cmd,Start,1");
    AT_Command(&s, AT_BLUETOOTH, body, reply, sizeof(reply));
    assert(!strcmp(reply, "E,owner,Start\n") && !s.running);

    strcpy(body, "cmd,Stop,1");
    AT_Command(&s, AT_BLUETOOTH, body, reply, sizeof(reply));
    assert(!strcmp(reply, "OK,Stop\n") && s.owner == AT_BLUETOOTH);
    strcpy(body, "cmd,Start,1");
    AT_Command(&s, AT_BLUETOOTH, body, reply, sizeof(reply));
    assert(!strcmp(reply, "E,not-ready,Start\n") && !s.running);
    s.ready = 1; s.uprightSamples = 20; s.sensorTick = s.tick;
    strcpy(body, "slider,AngleKp,6.25");
    AT_Command(&s, AT_BLUETOOTH, body, reply, sizeof(reply));
    assert(!strcmp(reply, "OK,AngleKp\n") && s.angle.Kp == 6.25f);
    strcpy(body, "slider,AngleKp,NaN");
    AT_Command(&s, AT_BLUETOOTH, body, reply, sizeof(reply));
    assert(!strcmp(reply, "E,number,AngleKp\n") && s.angle.Kp == 6.25f);
    strcpy(body, "slider,AngleKp,21");
    AT_Command(&s, AT_BLUETOOTH, body, reply, sizeof(reply));
    assert(!strcmp(reply, "E,range,AngleKp\n") && s.angle.Kp == 6.25f);
    strcpy(body, "slider,AngleKp,1,2");
    AT_Command(&s, AT_BLUETOOTH, body, reply, sizeof(reply));
    assert(!strcmp(reply, "E,format,frame\n"));

    s.tick = 0xFFFFFF00u; s.sensorTick = s.tick; s.uprightSamples = 20;
    strcpy(body, "cmd,Start,1");
    AT_Command(&s, AT_BLUETOOTH, body, reply, sizeof(reply));
    assert(!strcmp(reply, "OK,Start\n") && s.running);
    strcpy(body, "slider,AngleKp,8");
    AT_Command(&s, AT_BLUETOOTH, body, reply, sizeof(reply));
    assert(!strcmp(reply, "E,busy,AngleKp\n") && s.angle.Kp == 6.25f);
    s.lastHeartbeat = s.tick;
    strcpy(body, "hb,123");
    AT_Command(&s, AT_WIRED, body, reply, sizeof(reply));
    assert(s.lastHeartbeat == 0xFFFFFF00u);
    s.sensorTick = 0xFFFFFF00u + 499u;
    AT_Tick(&s, 0xFFFFFF00u + 499u);
    assert(s.running);
    s.sensorTick = 0xFFFFFF00u + 500u;
    AT_Tick(&s, 0xFFFFFF00u + 500u);
    assert(!s.running && s.fault == AT_HEARTBEAT && offCount > 0);

    s.fault = AT_OK; s.tick = 100; s.sensorTick = 100; s.uprightSamples = 20;
    strcpy(body, "cmd,Start,1");
    AT_Command(&s, AT_BLUETOOTH, body, reply, sizeof(reply));
    assert(!strcmp(reply, "OK,Start\n"));
    strcpy(body, "cmd,Stop,1");
    AT_Command(&s, AT_WIRED, body, reply, sizeof(reply));
    assert(!strcmp(reply, "OK,Stop\n") && !s.running && s.owner == AT_WIRED);

    /* A tipped raw angle must never pass merely because the filter starts at zero. */
    s.uprightSamples = 0;
    for (i = 0; i < 30; ++i) AT_SensorSample(&s, 45, 1, i * 10, 1);
    assert(s.uprightSamples == 0);
    for (i = 0; i < 20; ++i) AT_SensorSample(&s, 1, 1, 400 + i * 10, 1);
    assert(s.uprightSamples == 20 && s.ready);
    s.running = 1;
    AT_SensorSample(&s, 0, 0, 600, 0);
    assert(!s.running && !s.ready && !s.uprightSamples && s.fault == AT_SENSOR);
    s.running = 1;
    AT_SensorSample(&s, 55, 55, 610, 1);
    assert(!s.running && s.fault == AT_TILT);
    s.fault = AT_TIMING;
    strcpy(body, "cmd,Stop,1");
    AT_Command(&s, AT_WIRED, body, reply, sizeof(reply));
    assert(!strcmp(reply, "OK,Stop\n") && s.fault == AT_TIMING);

    {
        const char *invalid[] = {"", " ", "1x", "0x1p0", "Inf", "1e999", "-1", "20.0000001"};
        for (i = 0; i < sizeof(invalid) / sizeof(invalid[0]); ++i) {
            snprintf(body, sizeof(body), "slider,AngleKp,%s", invalid[i]);
            AT_Command(&s, AT_WIRED, body, reply, sizeof(reply));
            assert(strncmp(reply, "E,", 2) == 0 && s.angle.Kp == 6.25f);
        }
    }

    frame.active = 1; frame.length = 0; frame.lastByte = 0;
    assert(AT_Byte(&frame, 'x', 201) == -1);
    frame.active = 1; frame.length = 0;
    for (i = 0; i < AT_FRAME_SIZE; ++i) assert(AT_Byte(&frame, 'x', 300) <= 0);
    assert(!frame.active);
    /* Bounded parser under arbitrary byte streams. */
    for (i = 0; i < 65536; ++i) {
        int complete = AT_Byte(&frame, (uint8_t)(i * 37u), i);
        assert(frame.length < AT_FRAME_SIZE);
        if (complete == 1) {
            AT_Command(&s, AT_WIRED, frame.data, reply, sizeof(reply));
            assert(!s.running);
        }
    }
    puts("AutoTune protocol and watchdog tests: PASS");
    return 0;
}
